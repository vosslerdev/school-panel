import "server-only";

import { gql, gqlAdmin, Runner } from "@/lib/graphql";

// Запросы кабинета преподавателя. Скоупинг задаётся явно, по teacher_id,
// который маршрут берёт не из тела запроса, а из сессии или привязки
// устройства (web/lib/device-auth.ts). По умолчанию запрос идёт от роли
// пользователя (веб-клиент, permissions в Hasura metadata); мобильный клиент
// подставляет gqlAdmin — у него нет JWT, его роль играет подпись устройства.

interface NestedRow {
  id: number;
  [key: string]: unknown;
}

export interface ClassItem {
  id: number;
  date: string;
  time_start: string;
  time_end: string;
  room: string;
  kind: string | null;
  teacher_id: number | null;
  substitution_reason: string | null;
  discipline: {
    id: number;
    name: string;
    teacher_id: number;
    teacher_assignments: { teacher_id: number }[];
    group: { id: number; name: string };
  };
}

/** Преподаватели для выбора назначенного на пару: id и ФИО. */
export async function getTeacherOptions(run: Runner = gql): Promise<{ id: number; name: string }[]> {
  const data = await must<{ items: { id: number; name: string }[] }>(
    await run(`query TO { items: teacher(order_by: { name: asc }) { id name } }`),
  );
  return data.items;
}

async function must<T>(res: { data?: T; errors?: { message: string }[] }): Promise<T> {
  if (res.errors || !res.data) {
    throw new Error(res.errors?.map((e) => e.message).join("; ") ?? "Ошибка запроса");
  }
  return res.data;
}

/** Число студентов группы — для карточки пары в календаре (P1 п.3). */
export async function getGroupSizes(
  run: Runner = gql,
): Promise<Record<number, number>> {
  const data = await must<{ items: { id: number; students_aggregate: { aggregate: { count: number } } }[] }>(
    await run(`query G { items: study_group { id students_aggregate { aggregate { count } } } }`),
  );
  return Object.fromEntries(data.items.map((g) => [g.id, g.students_aggregate.aggregate.count]));
}

export async function getSchedule(teacherId: number, run: Runner = gql): Promise<ClassItem[]> {
  const data = await must<{ items: ClassItem[] }>(
    await run(
      `query S($t: Int!) {
  items: class(where: { _or: [
    { teacher_id: { _eq: $t } },
    { _and: [
      { teacher_id: { _is_null: true } },
      { discipline: { _or: [
        { teacher_id: { _eq: $t } },
        { teacher_assignments: { teacher_id: { _eq: $t } } }
      ] } }
    ] }
  ] }, order_by: { date: asc, time_start: asc }) {
    id date time_start time_end room kind teacher_id substitution_reason
    discipline { id name teacher_id teacher_assignments { teacher_id } group { id name } }
  }
}`,
      { t: teacherId },
    ),
  );
  return data.items;
}

/** Отметки принимает только фактический преподаватель пары. */
export async function getClassForTeacher(
  classId: number,
  teacherId: number,
  run: Runner = gql,
): Promise<{ ok: true; row: NestedRow } | { ok: false; reason: string }> {
  const res = await run<{ row: NestedRow | null }>(
    `query C($id: Int!) {
  row: class_by_pk(id: $id) {
    id date time_start time_end room kind teacher_id substitution_reason
    discipline { id name teacher_id teacher_assignments { teacher_id } group { id name } }
  }
}`,
    { id: classId },
  );
  if (res.errors || !res.data) {
    return { ok: false, reason: res.errors?.map((e) => e.message).join("; ") ?? "Ошибка запроса" };
  }
  const row = res.data.row;
  if (!row) return { ok: false, reason: "Занятие не найдено" };
  const discipline = row.discipline as { teacher_id: number; teacher_assignments: { teacher_id: number }[] };
  const assignedToDiscipline = discipline.teacher_id === teacherId ||
    discipline.teacher_assignments.some((a) => a.teacher_id === teacherId);
  const teachesClass = row.teacher_id === null || row.teacher_id === undefined
    ? assignedToDiscipline
    : Number(row.teacher_id) === teacherId;
  if (!teachesClass) {
    return { ok: false, reason: "Занятие не принадлежит выбранному преподавателю" };
  }
  return { ok: true, row };
}

export async function getRoster(
  classId: number,
  groupId: number,
  run: Runner = gql,
): Promise<{
  students: NestedRow[];
  statuses: { student_id: number; present: boolean; late_minutes: number | null }[];
}> {
  return must(
    await run(
      `query R($g: Int!, $c: Int!) {
  students: student(where: { group_id: { _eq: $g } }, order_by: { name: asc }) {
    id name
  }
  statuses: status(where: { class_id: { _eq: $c } }) {
    student_id present late_minutes
  }
}`,
      { g: groupId, c: classId },
    ),
  );
}

/** Отметка: «present» — был, «late» — был с опозданием, «absent» — не пришёл (P1 п.4). */
export type PresenceMark = { kind: "present" } | { kind: "late"; minutes: number } | { kind: "absent" };

export async function setPresence(
  teacherId: number,
  classId: number,
  studentId: number,
  mark: PresenceMark,
  run: Runner = gql,
): Promise<void> {
  const owned = await getClassForTeacher(classId, teacherId, run);
  if (!owned.ok) throw new Error(owned.reason);
  if (mark.kind === "late" && (!Number.isFinite(mark.minutes) || mark.minutes <= 0 || mark.minutes > 240)) {
    throw new Error("Опоздание указывается от 1 до 240 минут");
  }

  // present=true и late_minutes>0 — опоздал; present=false — не пришёл.
  const present = mark.kind !== "absent";
  const lateMinutes = mark.kind === "late" ? Math.round(mark.minutes) : null;

  const upd = await run<{ affected: { returning: { id: number }[] } }>(
    `mutation U($c: Int!, $s: Int!, $p: Boolean!, $late: Int) {
  affected: update_status(
    where: { class_id: { _eq: $c }, student_id: { _eq: $s } },
    _set: { present: $p, late_minutes: $late }
  ) { returning { id } }
}`,
    { c: classId, s: studentId, p: present, late: lateMinutes },
  );
  if (upd.errors) throw new Error(upd.errors.map((e) => e.message).join("; "));
  if ((upd.data?.affected.returning.length ?? 0) > 0) return;

  const c = await run<{ row: { discipline: { group_id: number } } | null }>(
    `query C($id: Int!) { row: class_by_pk(id: $id) { discipline { group_id } } }`,
    { id: classId },
  );
  const st = await run<{ row: { group_id: number } | null }>(
    `query S($id: Int!) { row: student_by_pk(id: $id) { group_id } }`,
    { id: studentId },
  );
  const groupId = c.data?.row?.discipline.group_id;
  if (!groupId || st.data?.row?.group_id !== groupId) {
    throw new Error("Студент не принадлежит группе этого занятия");
  }

  const ins = await run(
    `mutation I($c: Int!, $s: Int!, $p: Boolean!, $late: Int) {
  insert_status(objects: [{ class_id: $c, student_id: $s, present: $p, late_minutes: $late }]) {
    returning { id }
  }
}`,
    { c: classId, s: studentId, p: present, late: lateMinutes },
  );
  if (ins.errors) throw new Error(ins.errors.map((e) => e.message).join("; "));
}

// ---------- Отчёты (P2) ----------

// ---------- Предметы преподавателя ----------
// Дисциплина одна на название и группу, а преподаватели связаны с ней через
// discipline_teacher. Присоединение к чужой дисциплине не создаёт её дубль.

export interface SubjectEntry {
  id: number;
  group_id: number;
  group_name: string;
  teacher_ids: number[];
}

export interface SubjectManageData {
  subjects: { name: string; groups: SubjectEntry[] }[];
  allGroups: { id: number; name: string }[];
  /** ФИО преподавателя для шапки карты предметов. */
  teacherName: string | null;
}

export async function getSubjectsManage(teacherId: number, run: Runner = gql): Promise<SubjectManageData> {
  const d = await must<{
    items: {
      id: number;
      name: string;
      group: { id: number; name: string };
      teacher_assignments: { teacher_id: number }[];
    }[];
  }>(
    await run(
      `query D($t: Int!) {
  items: discipline(where: { _or: [
    { teacher_id: { _eq: $t } },
    { teacher_assignments: { teacher_id: { _eq: $t } } }
  ] }, order_by: { name: asc }) {
    id name
    teacher_assignments { teacher_id }
    group { id name }
  }
}`,
      { t: teacherId },
    ),
  );
  const t = await run<{ row: { name: string } | null }>(
    `query T($id: Int!) { row: teacher_by_pk(id: $id) { name } }`,
    { id: teacherId },
  );
  const g = await must<{ items: { id: number; name: string }[] }>(
    await run(`query G { items: study_group(order_by: { name: asc }) { id name } }`),
  );
  const byName = new Map<string, SubjectEntry[]>();
  for (const row of d.items) {
    const list = byName.get(row.name) ?? [];
    list.push({
      id: Number(row.id),
      group_id: row.group.id,
      group_name: row.group.name,
      teacher_ids: row.teacher_assignments.map((a) => a.teacher_id),
    });
    byName.set(row.name, list);
  }
  return {
    subjects: [...byName.entries()]
      .map(([name, groups]) => ({ name, groups: groups.sort((a, b) => a.group_name.localeCompare(b.group_name)) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    allGroups: g.items,
    teacherName: t.data?.row?.name ?? null,
  };
}

async function requireOwnDiscipline(run: Runner, teacherId: number, disciplineId: number): Promise<void> {
  const res = await run<{
    row: { teacher_id: number; teacher_assignments: { teacher_id: number }[] } | null;
  }>(
    `query D($id: Int!) {
  row: discipline_by_pk(id: $id) { teacher_id teacher_assignments { teacher_id } }
}`,
    { id: disciplineId },
  );
  if (res.errors || !res.data?.row) throw new Error("Предмет не найден");
  const own = Number(res.data.row.teacher_id) === teacherId ||
    res.data.row.teacher_assignments.some((a) => a.teacher_id === teacherId);
  if (!own) throw new Error("Предмет не принадлежит выбранному преподавателю");
}

async function assignSubjectGroups(
  teacherId: number,
  name: string,
  groupIds: number[],
  run: Runner,
): Promise<number> {
  const ids = [...new Set(groupIds)];
  const existing = await must<{
    items: { id: number; group_id: number; teacher_assignments: { teacher_id: number }[] }[];
  }>(
    await run(
      `query E($t: Int!, $name: String!) {
  items: discipline(where: { name: { _eq: $name } }) {
    id group_id
    teacher_assignments(where: { teacher_id: { _eq: $t } }) { teacher_id }
  }
}`,
      { t: teacherId, name },
    ),
  );
  const byGroup = new Map(existing.items.map((d) => [d.group_id, d]));
  const assignmentIds: number[] = [];
  const fresh: number[] = [];
  for (const groupId of ids) {
    const row = byGroup.get(groupId);
    if (!row) fresh.push(groupId);
    else if (row.teacher_assignments.length === 0) assignmentIds.push(row.id);
  }

  if (fresh.length > 0) {
    const ins = await run<{ insert_discipline?: { returning: { id: number; group_id: number }[] } }>(
      `mutation I($objects: [discipline_insert_input!]!) {
  insert_discipline(objects: $objects) { returning { id group_id } }
}`,
      { objects: fresh.map((g) => ({ name, group_id: g, teacher_id: teacherId })) },
    );
    if (ins.errors) throw new Error(ins.errors.map((e) => e.message).join("; "));
    assignmentIds.push(...(ins.data?.insert_discipline?.returning.map((d) => d.id) ?? []));
  }
  if (assignmentIds.length > 0) {
    const ins = await run(
      `mutation A($objects: [discipline_teacher_insert_input!]!) {
  insert_discipline_teacher(objects: $objects) { returning { discipline_id } }
}`,
      { objects: assignmentIds.map((d) => ({ discipline_id: d, teacher_id: teacherId })) },
    );
    if (ins.errors) throw new Error(ins.errors.map((e) => e.message).join("; "));
  }
  return assignmentIds.length;
}

export async function subjectCreate(
  teacherId: number,
  name: string,
  groupIds: number[],
  run: Runner = gql,
): Promise<void> {
  if (!name.trim()) throw new Error("Укажите название предмета");
  if (groupIds.length === 0) throw new Error("Выберите хотя бы одну группу");
  const added = await assignSubjectGroups(teacherId, name.trim(), groupIds, run);
  if (added === 0) throw new Error("Все выбранные группы уже привязаны к этому предмету");
}

export async function subjectRename(teacherId: number, oldName: string, newName: string, run: Runner = gql): Promise<void> {
  if (!newName.trim()) throw new Error("Укажите новое название");
  const upd = await run<{ update_discipline: { returning: { id: number }[] } }>(
    `mutation U($t: Int!, $old: String!, $new: String!) {
  update_discipline(where: { _and: [
    { name: { _eq: $old } },
    { _or: [{ teacher_id: { _eq: $t } }, { teacher_assignments: { teacher_id: { _eq: $t } } }] }
  ] }, _set: { name: $new }) {
    returning { id }
  }
}`,
    { t: teacherId, old: oldName, new: newName.trim() },
  );
  if (upd.errors) throw new Error(upd.errors.map((e) => e.message).join("; "));
  if ((upd.data?.update_discipline.returning.length ?? 0) === 0) throw new Error("Предмет не найден");
}

export async function subjectAssignGroups(
  teacherId: number,
  name: string,
  groupIds: number[],
  run: Runner = gql,
): Promise<number> {
  if (groupIds.length === 0) return 0;
  return assignSubjectGroups(teacherId, name, groupIds, run);
}

export async function subjectRemoveGroup(teacherId: number, disciplineId: number, run: Runner = gql): Promise<void> {
  await requireOwnDiscipline(run, teacherId, disciplineId);
  const used = await must<{ aggregate: { count: number } }>(
    await run(
      `query C($d: Int!) { aggregate: class_aggregate(where: { discipline_id: { _eq: $d } }) { aggregate { count } } }`,
      { d: disciplineId },
    ),
  );
  if (used.aggregate.count > 0) {
    throw new Error(
      `По предмету уже есть занятия (${used.aggregate.count}) — сначала их надо убрать; снимите группы через администратора`,
    );
  }
  const current = await must<{
    row: { teacher_id: number; teacher_assignments: { teacher_id: number }[] } | null;
  }>(
    await run(`query D($id: Int!) {
  row: discipline_by_pk(id: $id) { teacher_id teacher_assignments { teacher_id } }
}`, { id: disciplineId }),
  );
  const others = current.row?.teacher_assignments.filter((a) => a.teacher_id !== teacherId) ?? [];
  if (current.row?.teacher_id === teacherId && others.length > 0) {
    const upd = await run(
      `mutation P($id: Int!, $t: Int!) {
  update_discipline_by_pk(pk_columns: { id: $id }, _set: { teacher_id: $t }) { id }
}`,
      { id: disciplineId, t: others[0].teacher_id },
    );
    if (upd.errors) throw new Error(upd.errors.map((e) => e.message).join("; "));
  }
  const del = await run(
    `mutation D($id: Int!, $t: Int!) {
  delete_discipline_teacher_by_pk(discipline_id: $id, teacher_id: $t) { discipline_id }
}`,
    { id: disciplineId, t: teacherId },
  );
  if (del.errors) throw new Error(del.errors.map((e) => e.message).join("; "));
  if (others.length === 0) {
    const remove = await run<{ delete_discipline_by_pk: { id: number } | null }>(
      `mutation D($id: Int!) { delete_discipline_by_pk(id: $id) { id } }`,
      { id: disciplineId },
    );
    if (remove.errors) throw new Error(remove.errors.map((e) => e.message).join("; "));
    if (!remove.data?.delete_discipline_by_pk) throw new Error("Предмет не найден");
  }
}

export interface ClassUpdateInput {
  date: string;
  timeStart: string;
  timeEnd: string;
  room: string;
  teacherId?: number;
  substitutionReason?: string;
}

/** Пару правит штатный преподаватель дисциплины или фактический ведущий. */
export async function classUpdate(
  teacherId: number,
  classId: number,
  input: ClassUpdateInput,
  run: Runner = gql,
): Promise<void> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error("Дата в формате ГГГГ-ММ-ДД");
  const time = (value: string, label: string) => {
    if (!/^\d{2}:\d{2}$/.test(value)) throw new Error(`${label}: формат ЧЧ:ММ`);
    return value;
  };
  const timeStart = time(input.timeStart, "Время начала");
  const timeEnd = time(input.timeEnd, "Время конца");
  if (timeStart >= timeEnd) throw new Error("Конец пары должен быть позже начала");
  if (input.room.length > 50) throw new Error("Аудитория: не больше 50 символов");

  const pair = await getClassTeachers(classId, run);
  if (!pair) throw new Error("Пара не найдена");
  const assigned = pair.teacher_id ?? pair.discipline_teacher_id;
  if (!pair.discipline_teacher_ids.includes(teacherId) && teacherId !== assigned) {
    throw new Error("Редактировать пару может только преподаватель дисциплины или назначенный ведущий");
  }

  const substitution = resolveSubstitution(
    pair.discipline_teacher_id,
    pair.discipline_teacher_ids,
    input.teacherId,
    input.substitutionReason,
  );
  if (substitution.teacher_id !== teacherId && substitution.teacher_id !== pair.discipline_teacher_id) {
    await assertTeacherExists(substitution.teacher_id!, run);
  }

  const upd = await run<{ update_class_by_pk: { id: number } | null }>(
    `mutation U($id: Int!, $set: class_set_input!) {
  update_class_by_pk(pk_columns: { id: $id }, _set: $set) { id }
}`,
    {
      id: classId,
      set: {
        date: input.date,
        time_start: timeStart,
        time_end: timeEnd,
        room: input.room.trim(),
        teacher_id: substitution.teacher_id,
        substitution_reason: substitution.substitution_reason,
      },
    },
  );
  if (upd.errors) throw new Error(upd.errors.map((e) => e.message).join("; "));
  if (!upd.data?.update_class_by_pk) throw new Error("Пара не найдена");
}

// ---------- Дашборд преподавателя ----------

/** Создание пары вручную в дисциплине, на которую назначен преподаватель. */
export interface ClassCreateInput {
  disciplineId: number;
  date: string;
  timeStart: string;
  timeEnd: string;
  room: string;
  teacherId?: number;
  substitutionReason?: string;
}

/** Пара с дисциплиной: основной и штатные преподаватели, фактический ведущий. */
export interface ClassTeachersRow {
  id: number;
  discipline_id: number;
  discipline_teacher_id: number;
  discipline_teacher_ids: number[];
  teacher_id: number | null;
}

export async function getClassTeachers(classId: number, run: Runner = gql): Promise<ClassTeachersRow | null> {
  const res = await run<{
    row: {
      id: number;
      discipline_id: number;
      teacher_id: number | null;
      discipline: { teacher_id: number; teacher_assignments: { teacher_id: number }[] };
    } | null;
  }>(
    `query C($id: Int!) {
  row: class_by_pk(id: $id) {
    id
    discipline_id
    teacher_id
    discipline { teacher_id teacher_assignments { teacher_id } }
  }
}`,
    { id: classId },
  );
  if (res.errors) throw new Error(res.errors.map((e) => e.message).join("; "));
  const row = res.data?.row;
  if (!row) return null;
  return {
    id: row.id,
    discipline_id: row.discipline_id,
    discipline_teacher_id: Number(row.discipline.teacher_id),
    discipline_teacher_ids: [...new Set([
      Number(row.discipline.teacher_id),
      ...row.discipline.teacher_assignments.map((a) => a.teacher_id),
    ])],
    teacher_id: row.teacher_id === null ? null : Number(row.teacher_id),
  };
}

/** Причина нужна только замещающему вне штатных преподавателей дисциплины. */
function resolveSubstitution(
  disciplineTeacherId: number,
  disciplineTeacherIds: number[],
  teacherId: number | undefined,
  reason: string | undefined,
): { teacher_id: number | null; substitution_reason: string | null } {
  const effective = teacherId ?? disciplineTeacherId;
  const substituted = effective !== disciplineTeacherId && !disciplineTeacherIds.includes(effective);
  if (substituted && !(reason ?? "").trim()) {
    throw new Error("Укажите причину замены преподавателя (болезнь, отпуск и т.п.)");
  }
  return {
    teacher_id: effective,
    substitution_reason: substituted ? (reason ?? "").trim() : null,
  };
}

async function assertTeacherExists(teacherId: number, run: Runner): Promise<void> {
  const res = await run<{ row: { id: number } | null }>(
    `query T($id: Int!) { row: teacher_by_pk(id: $id) { id } }`,
    { id: teacherId },
  );
  if (res.errors || !res.data?.row) throw new Error("Назначенный преподаватель не найден");
}

export async function classCreate(teacherId: number, input: ClassCreateInput, run: Runner = gql): Promise<void> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error("Дата в формате ГГГГ-ММ-ДД");
  const time = (value: string, label: string) => {
    if (!/^\d{2}:\d{2}$/.test(value)) throw new Error(`${label}: формат ЧЧ:ММ`);
    return value;
  };
  const timeStart = time(input.timeStart, "Время начала");
  const timeEnd = time(input.timeEnd, "Время конца");
  if (timeStart >= timeEnd) throw new Error("Конец пары должен быть позже начала");
  if (input.room.length > 50) throw new Error("Аудитория: не больше 50 символов");

  const own = await run<{
    row: { teacher_id: number; teacher_assignments: { teacher_id: number }[] } | null;
  }>(
    `query D($id: Int!) {
  row: discipline_by_pk(id: $id) { teacher_id teacher_assignments { teacher_id } }
}`,
    { id: input.disciplineId },
  );
  if (own.errors || !own.data?.row) throw new Error("Дисциплина не найдена");
  const disciplineTeacherIds = [...new Set([
    Number(own.data.row.teacher_id),
    ...own.data.row.teacher_assignments.map((a) => a.teacher_id),
  ])];
  if (!disciplineTeacherIds.includes(teacherId)) throw new Error("Дисциплина не принадлежит выбранному преподавателю");
  const substitution = resolveSubstitution(
    Number(own.data.row.teacher_id),
    disciplineTeacherIds,
    input.teacherId,
    input.substitutionReason,
  );
  if (substitution.teacher_id !== teacherId) await assertTeacherExists(substitution.teacher_id!, run);

  const ins = await run<{ insert_class?: { returning: { id: number }[] } }>(
    `mutation I($objects: [class_insert_input!]!) {
  insert_class(objects: $objects) { returning { id } }
}`,
    {
      objects: [
        {
          discipline_id: input.disciplineId,
          date: input.date,
          time_start: timeStart,
          time_end: timeEnd,
          room: input.room.trim(),
          teacher_id: substitution.teacher_id,
          substitution_reason: substitution.substitution_reason,
        },
      ],
    },
  );
  if (ins.errors) throw new Error(ins.errors.map((e) => e.message).join("; "));
}

export interface Colleague {
  id: number;
  /** роль владельца профиля: у администраторов нет строки teacher */
  kind: "TEACHER" | "ADMIN" | "DEAN_ADMIN";
  name: string;
  position: string | null;
  academicDegree: string | null;
  academicTitle: string | null;
  office: string | null;
  phone: string | null;
  avatar: string | null;
  bio: string | null;
  giftPrefs: string | null;
}

export interface ColleagueQuery {
  /** поиск по ФИО, должности, кабинету и телефону */
  q?: string;
  page?: number;
  size?: number;
}

export interface ColleaguePage {
  items: Colleague[];
  total: number;
  page: number;
  pages: number;
}

export const COLLEAGUES_PAGE_SIZE = 24;

interface ColleagueRow {
  id: number;
  name: string;
  position: string | null;
  academic_degree: string | null;
  academic_title: string | null;
  office: string | null;
  phone: string | null;
  avatar: string | null;
  bio: string | null;
  gift_prefs: string | null;
}

const COLLEAGUE_QUERY = `
  items: teacher(where: $where, order_by: { name: asc }, limit: $limit, offset: $offset) {
    id name position academic_degree academic_title office phone avatar bio gift_prefs
  }
  total: teacher_aggregate(where: $where) { aggregate { count } }`;

/** Коллеги: все преподаватели, кроме себя. Роль TEACHER читает профили
 * коллег (расширенный select на `teacher` в permissions), почта коллег при
 * этом остаётся закрытой — она лежит в `app_user` и не входит в список колонок.
 * Поиск и постраничность делает сервер: весь список в HTML не отправляем. */
export async function getColleagues(
  ownId: number,
  query: ColleagueQuery = {},
  run: Runner = gql,
): Promise<ColleaguePage> {
  const q = (query.q ?? "").trim();
  const size = query.size ?? COLLEAGUES_PAGE_SIZE;
  const pattern = `%${escapeLike(q)}%`;
  const where = q
    ? {
        id: { _neq: ownId },
        _or: [
          { name: { _ilike: pattern } },
          { position: { _ilike: pattern } },
          { office: { _ilike: pattern } },
          { phone: { _ilike: pattern } },
        ],
      }
    : { id: { _neq: ownId } };

  const admins = await fetchAdminColleagues(run, ownId, q);
  const wanted = Math.max(1, query.page ?? 1);
  let page = await fetchColleaguePage(where, size, (wanted - 1) * size, run);

  const pageItems = (teacherPage: typeof page, requested: number): Colleague[] => {
    const offset = (requested - 1) * size;
    const adminOffset = Math.max(0, offset - teacherPage.total);
    const adminLimit = Math.max(0, size - teacherPage.items.length);
    return [
      ...teacherPage.items.map(toColleague),
      ...admins.slice(adminOffset, adminOffset + adminLimit),
    ];
  };

  let items = pageItems(page, wanted);
  const total = page.total + admins.length;
  const pages = Math.max(1, Math.ceil(total / size));
  if (total > 0 && items.length === 0 && wanted > 1) {
    page = await fetchColleaguePage(where, size, (pages - 1) * size, run);
    items = pageItems(page, pages);
  }

  return { items, total, page: Math.min(wanted, pages), pages };
}

interface AdminRow {
  id: number;
  role: string;
  name: string | null;
  avatar: string | null;
  bio: string | null;
  gift_prefs: string | null;
}

async function fetchAdminColleagues(run: Runner, ownId: number, q: string): Promise<Colleague[]> {
  const data = await must<{ items: AdminRow[] }>(
    await run(
      `query AdminColleagues {
  items: app_user(where: { role: { _in: ["ADMIN", "DEAN_ADMIN"] } }, order_by: { id: asc }) {
    id role name avatar bio gift_prefs
  }
}`,
    ),
  );
  const needle = q.toLocaleLowerCase("ru-RU");
  return data.items
    .map((a) => {
      const role = a.role === "DEAN_ADMIN" ? ("DEAN_ADMIN" as const) : ("ADMIN" as const);
      return {
        id: a.id,
        kind: role,
        name: a.name?.trim() || (role === "DEAN_ADMIN" ? "Администратор деканата" : "Администратор"),
        position: null,
        academicDegree: null,
        academicTitle: null,
        office: null,
        phone: null,
        avatar: a.avatar,
        bio: a.bio,
        giftPrefs: a.gift_prefs,
      };
    })
    .filter((person) => {
      if (person.id === ownId) return false;
      if (!needle) return true;
      const role = person.kind === "DEAN_ADMIN" ? "администратор деканата" : "администратор системы";
      return `${person.name} ${role}`.toLocaleLowerCase("ru-RU").includes(needle);
    });
}

async function fetchColleaguePage(
  where: Record<string, unknown>,
  limit: number,
  offset: number,
  run: Runner,
): Promise<{ items: ColleagueRow[]; total: number }> {
  const data = await must<{ items: ColleagueRow[]; total: { aggregate: { count: number } } }>(
    await run(`query Colleagues($where: teacher_bool_exp!, $limit: Int!, $offset: Int!) {${COLLEAGUE_QUERY}}`, {
      where,
      limit,
      offset,
    }),
  );
  return { items: data.items, total: data.total.aggregate.count };
}

function toColleague(t: ColleagueRow): Colleague {
  return {
    id: t.id,
    kind: "TEACHER",
    name: t.name,
    position: t.position,
    academicDegree: t.academic_degree,
    academicTitle: t.academic_title,
    office: t.office,
    phone: t.phone,
    avatar: t.avatar,
    bio: t.bio,
    giftPrefs: t.gift_prefs,
  };
}

/** Экранирование спецсимволов LIKE/ILIKE, чтобы «%» в запросе не ловил всё. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/** Подробная визитка человека для модального окна «Подробнее». */
export interface ProfileCard {
  id: number;
  kind: "TEACHER" | "ADMIN" | "DEAN_ADMIN";
  name: string;
  /** почта входа: у преподавателя закрыта (видит её только администратор) */
  email: string | null;
  avatar: string | null;
  bio: string | null;
  giftPrefs: string | null;
  phone: string | null;
  position: string | null;
  office: string | null;
  academicDegree: string | null;
  academicTitle: string | null;
  /** кафедра преподавателя (у администратора строки teacher нет) */
  place: string | null;
  /** непосредственный руководитель */
  superior: string | null;
  /** деканат учётки DEAN_ADMIN; у остальных ролей нет */
  deanery?: string | null;
}

const PROFILE_QUERY = `
  query Profile($id: Int!) {
    row: teacher_by_pk(id: $id) {
      id name position phone office avatar bio gift_prefs academic_degree academic_title
      department { name }
      superior { name }
    }
    account: app_user_by_pk(id: $id) {
      id role name avatar bio gift_prefs
      deanery { name }
    }
  }`;

/**
 * Визитка одного человека по его id (= `app_user.id`, он же `teacher.id`).
 * Читается от admin secret: у роли TEACHER в select на `teacher` нет связей
 * «кафедра» и «руководитель», а визитка их показывает. Границы задаёт сервер:
 * запрос идёт по точному id, почта коллеги в ответ не попадает.
 */
export async function getProfileCard(id: number, run: Runner = gqlAdmin): Promise<ProfileCard | null> {
  const res = await run<{
    row: {
      id: number;
      name: string;
      position: string | null;
      phone: string | null;
      office: string | null;
      avatar: string | null;
      bio: string | null;
      gift_prefs: string | null;
      academic_degree: string | null;
      academic_title: string | null;
      department: { name: string } | null;
      superior: { name: string } | null;
    } | null;
    account: {
      id: number;
      role: string;
      name: string | null;
      avatar: string | null;
      bio: string | null;
      gift_prefs: string | null;
      deanery: { name: string } | null;
    } | null;
  }>(PROFILE_QUERY, { id });
  if (res.errors || !res.data) return null;

  const t = res.data.row;
  if (t) {
    return {
      id: t.id,
      kind: "TEACHER",
      name: t.name,
      email: null,
      avatar: t.avatar,
      bio: t.bio,
      giftPrefs: t.gift_prefs,
      phone: t.phone,
      position: t.position,
      office: t.office,
      academicDegree: t.academic_degree,
      academicTitle: t.academic_title,
      place: t.department?.name ?? null,
      superior: t.superior?.name ?? null,
    };
  }

  const account = res.data.account;
  if (!account || (account.role !== "ADMIN" && account.role !== "DEAN_ADMIN")) return null;
  const kind = account.role === "DEAN_ADMIN" ? "DEAN_ADMIN" : "ADMIN";
  return {
    id: account.id,
    kind,
    name: account.name?.trim() || (kind === "DEAN_ADMIN" ? "Администратор деканата" : "Администратор"),
    email: null,
    avatar: account.avatar,
    bio: account.bio,
    giftPrefs: account.gift_prefs,
    phone: null,
    position: null,
    office: null,
    academicDegree: null,
    academicTitle: null,
    place: null,
    superior: null,
    deanery: account.deanery?.name ?? null,
  };
}

export interface TeacherDashboard {
  /** привязок «предмет + группа» */
  subjects: number;
  /** уникальных названий предметов */
  uniqueSubjects: number;
  groups: number;
  students: number;
  classesTotal: number;
  classesUpcoming: number;
  absences: number;
  absencesBySubject: { name: string; count: number }[];
  absencesByMonth: { month: string; count: number }[];
  nextClass: null | {
    date: string;
    time_start: string;
    room: string;
    discipline: string;
    group: string;
  };
  perGroup: { group: string; students: number; subjects: number }[];
  attendance: { classId: number; studentId: number; date: string; present: boolean }[];
  classesYear: { id: number; date: string; teacherId: number; subjectName: string }[];
}

export async function getTeacherDashboard(teacherId: number, run: Runner = gql): Promise<TeacherDashboard> {
  const d = await must<{ items: { name: string; group: { id: number; name: string } }[] }>(
    await run(
      `query D($t: Int!) {
  items: discipline(where: { _or: [
    { teacher_id: { _eq: $t } },
    { teacher_assignments: { teacher_id: { _eq: $t } } }
  ] }) { name group { id name } }
}`,
      { t: teacherId },
    ),
  );
  const groupIds = [...new Set(d.items.map((r) => r.group.id))];
  const students = groupIds.length
    ? await must<{ items: { id: number; group_id: number }[] }>(
        await run(
          `query S($ids: [Int!]) {
  items: student(where: { group_id: { _in: $ids } }) { id group_id }
}`,
          { ids: groupIds },
        ),
      )
    : { items: [] };
  const classes = await must<{ items: { id: number; date: string; time_start: string; room: string; discipline: { name: string; group: { name: string } } }[] }>(
    await run(
      `query C($t: Int!) {
  items: class(where: { _or: [
    { teacher_id: { _eq: $t } },
    { _and: [
      { teacher_id: { _is_null: true } },
      { discipline: { _or: [
        { teacher_id: { _eq: $t } },
        { teacher_assignments: { teacher_id: { _eq: $t } } }
      ] } }
    ] }
  ] }) {
    id date time_start room
    discipline { name group { name } }
  }
}`,
      { t: teacherId },
    ),
  );
  const abs = await must<{ items: { id: number; class: { date: string; discipline: { name: string } } }[] }>(
    await run(
      `query A($t: Int!) {
  items: status(where: { present: { _eq: false }, class: { _or: [
    { teacher_id: { _eq: $t } },
    { _and: [
      { teacher_id: { _is_null: true } },
      { discipline: { _or: [
        { teacher_id: { _eq: $t } },
        { teacher_assignments: { teacher_id: { _eq: $t } } }
      ] } }
    ] }
  ] } }) {
    id
    class { date discipline { name } }
  }
}`,
      { t: teacherId },
    ),
  );

  const from = new Date(Date.now() - 364 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const attendance = await must<{
    items: { present: boolean; student_id: number; class_id: number; class: { date: string } }[];
  }>(
    await run(
      `query AttendanceDashboard($t: Int!, $from: date!) {
  items: status(where: { class: { _and: [
    { date: { _gte: $from } },
    { _or: [
      { teacher_id: { _eq: $t } },
      { _and: [
        { teacher_id: { _is_null: true } },
        { discipline: { _or: [
          { teacher_id: { _eq: $t } },
          { teacher_assignments: { teacher_id: { _eq: $t } } }
        ] } }
      ] }
    ] }
  ] } }) {
    present
    student_id
    class_id
    class { date }
  }
}`,
      { t: teacherId, from },
    ),
  );

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = classes.items
    .filter((c) => c.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time_start.localeCompare(b.time_start));
  const studentsByGroup = new Map<number, number>();
  for (const s of students.items) studentsByGroup.set(s.group_id, (studentsByGroup.get(s.group_id) ?? 0) + 1);
  const groupInfo = new Map<number, { name: string; subjects: Set<string> }>();
  for (const r of d.items) {
    const info = groupInfo.get(r.group.id) ?? { name: r.group.name, subjects: new Set<string>() };
    info.subjects.add(r.name);
    groupInfo.set(r.group.id, info);
  }

  const absencesBySubjectMap = new Map<string, number>();
  const absencesByMonthMap = new Map<string, number>();
  for (const a of abs.items) {
    const name = a.class?.discipline?.name ?? "—";
    absencesBySubjectMap.set(name, (absencesBySubjectMap.get(name) ?? 0) + 1);
    const key = (a.class?.date ?? "").slice(0, 7);
    if (key) absencesByMonthMap.set(key, (absencesByMonthMap.get(key) ?? 0) + 1);
  }
  const lastMonths: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    lastMonths.push(d.toISOString().slice(0, 7));
  }
  const next = upcoming[0];
  return {
    subjects: d.items.length,
    uniqueSubjects: new Set(d.items.map((r) => r.name)).size,
    groups: groupIds.length,
    students: students.items.length,
    classesTotal: classes.items.length,
    classesUpcoming: upcoming.length,
    absences: abs.items.length,
    absencesBySubject: [...absencesBySubjectMap.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    absencesByMonth: lastMonths.map((month) => ({ month, count: absencesByMonthMap.get(month) ?? 0 })),
    nextClass: next
      ? {
          date: next.date,
          time_start: next.time_start,
          room: next.room,
          discipline: next.discipline.name,
          group: next.discipline.group.name,
        }
      : null,
    perGroup: [...groupInfo.entries()]
      .map(([id, info]) => ({ group: info.name, students: studentsByGroup.get(id) ?? 0, subjects: info.subjects.size }))
      .sort((a, b) => b.students - a.students || a.group.localeCompare(b.group)),
    attendance: attendance.items.map((item) => ({
      classId: item.class_id,
      studentId: item.student_id,
      date: item.class.date,
      present: item.present,
    })),
    classesYear: classes.items
      .filter((item) => item.date >= from)
      .map((item) => ({ id: item.id, date: item.date, teacherId, subjectName: item.discipline.name })),
  };
}

export interface GroupsOverview {
  groups: {
    id: number;
    name: string;
    year: number;
    status: "active" | "graduated";
    students: { id: number; name: string; status: "active" | "archived" }[];
  }[];
  /** число пропусков (present = false) на студента */
  absences: Record<number, number>;
}

/** Период фильтра пропусков, YYYY-MM-DD; пустые границы — «всё время». */
export interface AbsencesRange {
  from?: string;
  to?: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Проверяет границы периода; несоответствующие формату отбрасываются. */
export function parseAbsencesRange(from: unknown, to: unknown): AbsencesRange {
  const range: AbsencesRange = {};
  if (typeof from === "string" && DATE_RE.test(from)) range.from = from;
  if (typeof to === "string" && DATE_RE.test(to)) range.to = to;
  // границы перепутаны местами — молча меняем, фильтр должен работать
  if (range.from && range.to && range.from > range.to) {
    [range.from, range.to] = [range.to, range.from];
  }
  return range;
}

export async function getGroupsOverview(
  range: AbsencesRange = {},
  opts: { includeArchived?: boolean } = {},
  run: Runner = gql,
): Promise<GroupsOverview> {
  // По умолчанию выпущенные группы и студенты в архиве скрыты: списки
  // остаются читаемыми спустя годы. Данные и отметки не удаляются —
  // с флагом includeArchived отчёты показывают всё (P2.2, история).
  // Аргументы — одной скобочной группой: `field(...) (...)` GraphQL не
  // разбирает («Expected Name, found (»).
  const groupArgs = opts.includeArchived
    ? `(order_by: { name: asc })`
    : `(where: { status: { _neq: "graduated" } }, order_by: { name: asc })`;
  const studentArgs = opts.includeArchived
    ? `(order_by: { name: asc })`
    : `(where: { status: { _neq: "archived" } }, order_by: { name: asc })`;
  const g = await must<{ items: GroupsOverview["groups"] }>(
    await run(
      `query G {
  items: study_group${groupArgs} {
    id name year status
    students${studentArgs} { id name status }
  }
}`,
    ),
  );
  // Период вшивается в текст запроса: значения строго YYYY-MM-DD (parseAbsencesRange),
  // а у Constellation 0.7.1 поведение null-переменных в компараторах не проверено.
  // Обе границы идут одним блоком class: повтор ключа в where GraphQL не разбирает
  // («There can be only one input field named "class"»).
  const conds = ['present: { _eq: false }'];
  if (range.from || range.to) {
    const dateConds: string[] = [];
    if (range.from) dateConds.push(`_gte: "${range.from}"`);
    if (range.to) dateConds.push(`_lte: "${range.to}"`);
    conds.push(`class: { date: { ${dateConds.join(", ")} } }`);
  }
  const st = await must<{ items: { student_id: number }[] }>(
    await run(
      `query A {
  items: status(where: { ${conds.join(", ")} }) { student_id }
}`,
    ),
  );
  const absences: Record<number, number> = {};
  for (const r of st.items) absences[r.student_id] = (absences[r.student_id] ?? 0) + 1;
  return { groups: g.items, absences };
}

export interface AbsenceSummaryRow {
  discipline: string;
  group_id: number;
  group: string;
  absences: number;
}

export interface AbsenceDetailRow {
  class_id: number;
  student_id: number;
  student: string;
  discipline: string;
  group_id: number;
  group: string;
  date: string;
  time_start: string;
  time_end: string;
  room: string;
  teacher_name: string | null;
}

/** Детальные пропуски за период: студент, пара, дата и фактический преподаватель. */
export async function getAbsencesDetail(
  range: AbsencesRange = {},
  run: Runner = gql,
): Promise<AbsenceDetailRow[]> {
  const conditions = ["present: { _eq: false }"];
  if (range.from || range.to) {
    const dates: string[] = [];
    if (range.from) dates.push(`_gte: "${range.from}"`);
    if (range.to) dates.push(`_lte: "${range.to}"`);
    conditions.push(`class: { date: { ${dates.join(", ")} } }`);
  }
  const data = await must<{
    items: {
      student_id: number;
      student: { id: number; name: string } | null;
      class: {
        id: number;
        date: string;
        time_start: string;
        time_end: string;
        room: string;
        teacher: { name: string } | null;
        discipline: {
          name: string;
          teacher: { name: string } | null;
          group: { id: number; name: string };
        };
      } | null;
    }[];
  }>(
    await run(
      `query A {
  items: status(where: { ${conditions.join(", ")} }) {
    student_id
    student { id name }
    class {
      id date time_start time_end room
      teacher { name }
      discipline { name teacher { name } group { id name } }
    }
  }
}`,
    ),
  );

  return data.items
    .filter((row) => row.student && row.class)
    .map((row) => ({
      class_id: row.class!.id,
      student_id: row.student_id,
      student: row.student!.name,
      discipline: row.class!.discipline.name,
      group_id: row.class!.discipline.group.id,
      group: row.class!.discipline.group.name,
      date: row.class!.date,
      time_start: row.class!.time_start,
      time_end: row.class!.time_end,
      room: row.class!.room,
      teacher_name: row.class!.teacher?.name ?? row.class!.discipline.teacher?.name ?? null,
    }))
    .sort((a, b) =>
      a.date.localeCompare(b.date) ||
      a.time_start.localeCompare(b.time_start) ||
      a.group.localeCompare(b.group) ||
      a.student.localeCompare(b.student),
    );
}

/** Сводка «предмет — группа — всего пропусков» (P2.2, чтение широкое).
 * Группировка в JS по названию и группе: group_by у Constellation 0.7.1
 * не поддерживается (AGENTS.md, P0 п.7). */
export async function getAbsencesSummary(
  run: Runner = gql,
  range: AbsencesRange = {},
): Promise<AbsenceSummaryRow[]> {
  const details = await getAbsencesDetail(range, run);
  const tally = new Map<string, AbsenceSummaryRow>();
  for (const row of details) {
    const key = `${row.group_id}:${row.discipline}`;
    const summary = tally.get(key) ?? {
      discipline: row.discipline,
      group_id: row.group_id,
      group: row.group,
      absences: 0,
    };
    summary.absences += 1;
    tally.set(key, summary);
  }
  return [...tally.values()];
}

// ---------- Отчёты ТЗ: предметы и пропуски студента (только просмотр) ----------

export interface DisciplineItem {
  id: number;
  name: string;
  group: { id: number; name: string };
}

/** Предметы, которые ведёт преподаватель (вкладка «Предметы», P1). */
export async function getMyDisciplines(teacherId: number, run: Runner = gql): Promise<DisciplineItem[]> {
  const data = await must<{ items: DisciplineItem[] }>(
    await run(
      `query MD($t: Int!) {
  items: discipline(where: { _or: [
    { teacher_id: { _eq: $t } },
    { teacher_assignments: { teacher_id: { _eq: $t } } }
  ] }, order_by: { name: asc }) { id name group { id name } }
}`,
      { t: teacherId },
    ),
  );
  return data.items;
}

export interface DisciplineGrid {
  discipline: { id: number; name: string; group: { id: number; name: string } };
  /** проведённые пары предмета */
  classes: { id: number; date: string; time_start: string }[];
  /** студенты группы предмета */
  students: { id: number; name: string }[];
  /** ключ «class_id:student_id» → отметка; нет ключа — пара ещё не отмечена */
  marks: Record<string, boolean>;
}

/** Таблица «студенты × проведённые пары» по предмету (P1, отчёт без правки). */
export async function getDisciplineGrid(
  teacherId: number,
  disciplineId: number,
  run: Runner = gql,
): Promise<DisciplineGrid> {
  const data = await must<{
    row: {
      id: number;
      name: string;
      teacher_id: number;
      teacher_assignments: { teacher_id: number }[];
      group: { id: number; name: string; students: { id: number; name: string }[] };
      classes: { id: number; date: string; time_start: string; statuses: { student_id: number; present: boolean }[] }[];
    } | null;
  }>(
    await run(
      `query DG($id: Int!, $t: Int!) {
  row: discipline_by_pk(id: $id) {
    id name teacher_id
    teacher_assignments { teacher_id }
    group { id name students(order_by: { name: asc }) { id name } }
    classes(
      where: { _or: [{ teacher_id: { _eq: $t } }, { teacher_id: { _is_null: true } }] }
      order_by: { date: asc, time_start: asc }
    ) { id date time_start statuses { student_id present } }
  }
}`,
      { id: disciplineId, t: teacherId },
    ),
  );
  const row = data.row;
  if (!row) throw new Error("Дисциплина не найдена");
  const own = Number(row.teacher_id) === teacherId || row.teacher_assignments.some((a) => a.teacher_id === teacherId);
  if (!own) throw new Error("Это не ваш предмет");

  const marks: Record<string, boolean> = {};
  for (const c of row.classes) {
    for (const st of c.statuses) marks[`${c.id}:${st.student_id}`] = st.present;
  }
  return {
    discipline: { id: row.id, name: row.name, group: { id: row.group.id, name: row.group.name } },
    classes: row.classes.map(({ id, date, time_start }) => ({ id, date, time_start })),
    students: row.group.students,
    marks,
  };
}

export interface StudentAbsenceItem {
  class_id: number;
  date: string;
  time_start: string;
  time_end: string;
  room: string;
  discipline_name: string;
  teacher_name: string | null;
}

export interface StudentAbsences {
  student: { id: number; name: string; group: { name: string } };
  absences: StudentAbsenceItem[];
}

/** Все пропуски студента по всем предметам (P2.2, отчёт открыт всем группам):
 * предмет, дата и время занятия, аудитория, преподаватель предмета. */
export async function getStudentAbsences(studentId: number, run: Runner = gql): Promise<StudentAbsences> {
  const data = await must<{
    row: {
      id: number;
      name: string;
      group: { name: string };
      statuses: {
        class_id: number;
        class: {
          date: string;
          time_start: string;
          time_end: string;
          room: string;
          teacher: { name: string } | null;
          discipline: { name: string; teacher: { name: string } | null };
        } | null;
      }[];
    } | null;
  }>(
    await run(
      `query SA($id: Int!) {
  row: student_by_pk(id: $id) {
    id name
    group { name }
    statuses(where: { present: { _eq: false } }) {
      class_id
      class { date time_start time_end room teacher { name } discipline { name teacher { name } } }
    }
  }
}`,
      { id: studentId },
    ),
  );
  const row = data.row;
  if (!row) throw new Error("Студент не найден");

  const absences = row.statuses
    .filter((s): s is typeof s & { class: NonNullable<typeof s.class> } => s.class !== null)
    .map((s) => ({
      class_id: s.class_id,
      date: s.class.date,
      time_start: s.class.time_start,
      time_end: s.class.time_end,
      room: s.class.room,
      discipline_name: s.class.discipline.name,
      teacher_name: s.class.teacher?.name ?? s.class.discipline.teacher?.name ?? null,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.time_start.localeCompare(b.time_start));
  return { student: { id: row.id, name: row.name, group: { name: row.group.name } }, absences };
}

// ---------- Профиль преподавателя (вкладка «Профиль» мобильного клиента) ----------

export interface TeacherProfile {
  name: string;
  email: string | null;
  department: string | null;
  position: string | null;
  academic_degree: string | null;
  academic_title: string | null;
  phone: string | null;
  office: string | null;
  bio: string | null;
}

/** Свои профильные данные: имя, почта, кафедра — читать; править можно
 * только разрешённые роли TEACHER колонки (см. apply_role_permissions). */
export async function getTeacherProfile(teacherId: number, run: Runner = gql): Promise<TeacherProfile> {
  const data = await must<{
    row: {
      name: string;
      position: string | null;
      academic_degree: string | null;
      academic_title: string | null;
      phone: string | null;
      office: string | null;
      bio: string | null;
      department: { name: string } | null;
      user: { email: string } | null;
    } | null;
  }>(
    await run(
      `query TP($t: Int!) {
  row: teacher_by_pk(id: $t) {
    name position academic_degree academic_title phone office bio
    department { name }
    user { email }
  }
}`,
      { t: teacherId },
    ),
  );
  const row = data.row;
  if (!row) throw new Error("Профиль не найден");
  return {
    name: row.name,
    email: row.user?.email ?? null,
    department: row.department?.name ?? null,
    position: row.position,
    academic_degree: row.academic_degree,
    academic_title: row.academic_title,
    phone: row.phone,
    office: row.office,
    bio: row.bio,
  };
}

export interface TeacherProfileInput {
  phone?: string;
  office?: string;
  position?: string;
  academic_degree?: string;
  academic_title?: string;
  bio?: string;
}

/** Сохранение соцблока и служебных полей. Должность в схеме NOT NULL —
 * пустая строка, остальные пустые значения уходят в NULL. Пароль, роль и
 * почта через это право не меняются — колонок в permissions нет. */
export async function saveTeacherProfile(
  teacherId: number,
  input: TeacherProfileInput,
  run: Runner = gql,
): Promise<void> {
  const clean = (v?: string): string | null => {
    const t = (v ?? "").trim();
    return t === "" ? null : t;
  };
  const upd = await run(
    `mutation SP($t: Int!, $phone: String, $office: String, $position: String, $degree: String, $title: String, $bio: String) {
  update_teacher_by_pk(
    pk_columns: { id: $t },
    _set: {
      phone: $phone, office: $office, position: $position,
      academic_degree: $degree, academic_title: $title, bio: $bio
    }
  ) { id }
}`,
    {
      t: teacherId,
      phone: clean(input.phone),
      office: clean(input.office),
      position: clean(input.position) ?? "",
      degree: clean(input.academic_degree),
      title: clean(input.academic_title),
      bio: clean(input.bio),
    },
  );
  if (upd.errors) throw new Error(upd.errors.map((e) => e.message).join("; "));
}

// ---------- Кураторство: состав группы ведёт куратор (решение владельца) ----------

export interface CuratorGroup {
  id: number;
  name: string;
  status: "active" | "graduated";
  students: { id: number; name: string; phone: string; status: "active" | "archived" }[];
}

export async function getCuratorGroups(teacherId: number, run: Runner = gql): Promise<CuratorGroup[]> {
  const data = await must<{ items: CuratorGroup[] }>(
    await run(
      `query CG($t: Int!) {
  items: study_group(where: { curator_id: { _eq: $t } }, order_by: { name: asc }) {
    id name status
    students(order_by: [{ status: asc }, { name: asc }]) { id name phone status }
  }
}`,
      { t: teacherId },
    ),
  );
  return data.items;
}

/** Группа действительно курируется этим преподавателем — проверяет сервер,
 * значение group_id из тела запроса не доверенное. */
async function requireCuratedGroup(run: Runner, teacherId: number, groupId: number): Promise<void> {
  const res = await run<{ row: { curator_id: number } | null }>(
    `query G($id: Int!) { row: study_group_by_pk(id: $id) { curator_id } }`,
    { id: groupId },
  );
  if (res.errors || !res.data?.row) throw new Error("Группа не найдена");
  if (Number(res.data.row.curator_id) !== teacherId) throw new Error("Вы не куратор этой группы");
}

async function studentCurator(run: Runner, studentId: number): Promise<number | null> {
  const res = await run<{ row: { group: { curator_id: number } } | null }>(
    `query S($id: Int!) { row: student_by_pk(id: $id) { group { curator_id } } }`,
    { id: studentId },
  );
  if (res.errors || !res.data?.row) return null;
  return Number(res.data.row.group.curator_id);
}

/** Добавление студента: создаётся только профиль, учётной записи у студента
 * нет (решение владельца 2026-10-15 — клиентами системы по ТЗ являются только
 * преподаватели и администратор). Запись идёт от роли TEACHER — границу
 * курируемых групп держит permission. */
export async function curatorAddStudent(
  teacherId: number,
  groupId: number,
  name: string,
  run: Runner = gql,
): Promise<void> {
  await requireCuratedGroup(run, teacherId, groupId);
  if (!name.trim()) throw new Error("ФИО обязательно");

  const ins = await run<{ insert_student?: { returning: { id: number }[] } }>(
    `mutation S($name: String!, $g: Int!) {
  insert_student(objects: [{ name: $name, group_id: $g }]) { returning { id } }
}`,
    { name: name.trim(), g: groupId },
  );
  if (ins.errors) throw new Error(ins.errors.map((e) => e.message).join("; "));
  if (!ins.data?.insert_student?.returning.length) throw new Error("Не удалось добавить студента");
}

export async function curatorUpdateStudent(
  teacherId: number,
  studentId: number,
  name: string,
  phone: string,
  run: Runner = gql,
  status?: "active" | "archived",
): Promise<void> {
  if (!name.trim()) throw new Error("ФИО обязательно");
  if (status !== undefined && status !== "active" && status !== "archived") {
    throw new Error("Неизвестный статус студента");
  }
  const curatorId = await studentCurator(run, studentId);
  if (curatorId === null) throw new Error("Студент не найден");
  if (curatorId !== teacherId) throw new Error("Вы не куратор группы этого студента");

  const upd = await run<{ update_student_by_pk: { id: number } | null }>(
    `mutation U($id: Int!, $set: student_set_input!) {
  update_student_by_pk(pk_columns: { id: $id }, _set: $set) { id }
}`,
    {
      id: studentId,
      set: { name: name.trim(), phone, ...(status ? { status } : {}) },
    },
  );
  if (upd.errors) throw new Error(upd.errors.map((e) => e.message).join("; "));
  if (!upd.data?.update_student_by_pk) throw new Error("Студент не найден");
}

export async function curatorRemoveStudent(
  teacherId: number,
  studentId: number,
  run: Runner = gql,
): Promise<void> {
  const curatorId = await studentCurator(run, studentId);
  if (curatorId === null) throw new Error("Студент не найден");
  if (curatorId !== teacherId) throw new Error("Вы не куратор группы этого студента");

  const del = await run<{ delete_student_by_pk: { id: number } | null }>(
    `mutation D($id: Int!) { delete_student_by_pk(id: $id) { id } }`,
    { id: studentId },
  );
  if (del.errors) throw new Error(del.errors.map((e) => e.message).join("; "));
  if (!del.data?.delete_student_by_pk) throw new Error("Студент не найден");
}
