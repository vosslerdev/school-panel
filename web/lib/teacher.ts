import "server-only";

import { gql, Runner, gqlAdmin } from "@/lib/graphql";
import { generatePassword, hashPassword } from "@/lib/password";
import { prepareEmail } from "@/lib/validation";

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
  discipline: {
    id: number;
    name: string;
    group: { id: number; name: string };
  };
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
      `query Schedule($t: Int!) {
  items: class(order_by: { date: desc, time_start: asc }, where: { discipline: { teacher_id: { _eq: $t } } }) {
    id date time_start time_end room
    discipline { id name group { id name } }
  }
}`,
      { t: teacherId },
    ),
  );
  return data.items;
}

/** Занятие доступно преподавателю только если ведётся его дисциплиной. */
export async function getClassForTeacher(
  classId: number,
  teacherId: number,
  run: Runner = gql,
): Promise<{ ok: true; row: NestedRow } | { ok: false; reason: string }> {
  const res = await run<{ row: NestedRow | null }>(
    `query C($id: Int!) {
  row: class_by_pk(id: $id) {
    id date time_start time_end room
    discipline { id name teacher_id group { id name } }
  }
}`,
    { id: classId },
  );
  if (res.errors || !res.data) {
    return { ok: false, reason: res.errors?.map((e) => e.message).join("; ") ?? "Ошибка запроса" };
  }
  const row = res.data.row;
  if (!row) return { ok: false, reason: "Занятие не найдено" };
  const discipline = row.discipline as { teacher_id: number };
  if (discipline.teacher_id !== teacherId) {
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

// ---------- Предметы преподавателя: ведёт сам (решение владельца) ----------
// «Предмет» в UI — это название; в схеме дисциплина хранится тройкой
// (название, группа, преподаватель), поэтому привязка группы к предмету —
// отдельная строка discipline. Права роли: insert/update/delete только
// по своим строкам (teacher_id = X-Hasura-User-Id).

export interface SubjectEntry {
  /** запись discipline — одна привязка «предмет + группа» */
  id: number;
  group_id: number;
  group_name: string;
}

export interface SubjectManageData {
  subjects: { name: string; groups: SubjectEntry[] }[];
  allGroups: { id: number; name: string }[];
}

export async function getSubjectsManage(teacherId: number, run: Runner = gql): Promise<SubjectManageData> {
  const d = await must<{
    items: { id: number; name: string; group: { id: number; name: string } }[];
  }>(
    await run(
      `query D($t: Int!) {
  items: discipline(where: { teacher_id: { _eq: $t } }, order_by: { name: asc }) {
    id name
    group { id name }
  }
}`,
      { t: teacherId },
    ),
  );
  const g = await must<{ items: { id: number; name: string }[] }>(
    await run(`query G { items: study_group(order_by: { name: asc }) { id name } }`),
  );
  const byName = new Map<string, SubjectEntry[]>();
  for (const row of d.items) {
    const list = byName.get(row.name) ?? [];
    list.push({ id: Number(row.id), group_id: row.group.id, group_name: row.group.name });
    byName.set(row.name, list);
  }
  return {
    subjects: [...byName.entries()]
      .map(([name, groups]) => ({ name, groups: groups.sort((a, b) => a.group_name.localeCompare(b.group_name)) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    allGroups: g.items,
  };
}

async function requireOwnDiscipline(run: Runner, teacherId: number, disciplineId: number): Promise<void> {
  const res = await run<{ row: { teacher_id: number } | null }>(
    `query D($id: Int!) { row: discipline_by_pk(id: $id) { teacher_id } }`,
    { id: disciplineId },
  );
  if (res.errors || !res.data?.row) throw new Error("Предмет не найден");
  if (Number(res.data.row.teacher_id) !== teacherId) throw new Error("Предмет не принадлежит выбранному преподавателю");
}

export async function subjectCreate(
  teacherId: number,
  name: string,
  groupIds: number[],
  run: Runner = gql,
): Promise<void> {
  if (!name.trim()) throw new Error("Укажите название предмета");
  if (groupIds.length === 0) throw new Error("Выберите хотя бы одну группу");
  const ins = await run<{ insert_discipline?: { returning: { id: number }[] } }>(
    `mutation I($objects: [discipline_insert_input!]!) {
  insert_discipline(objects: $objects) { returning { id } }
}`,
    { objects: groupIds.map((g) => ({ name: name.trim(), group_id: g, teacher_id: teacherId })) },
  );
  if (ins.errors) throw new Error(ins.errors.map((e) => e.message).join("; "));
}

export async function subjectRename(teacherId: number, oldName: string, newName: string, run: Runner = gql): Promise<void> {
  if (!newName.trim()) throw new Error("Укажите новое название");
  const upd = await run<{ update_discipline: { returning: { id: number }[] } }>(
    `mutation U($t: Int!, $old: String!, $new: String!) {
  update_discipline(where: { teacher_id: { _eq: $t }, name: { _eq: $old } }, _set: { name: $new }) {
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
  const existing = await must<{ items: { group_id: number }[] }>(
    await run(
      `query E($t: Int!, $name: String!) {
  items: discipline(where: { teacher_id: { _eq: $t }, name: { _eq: $name } }) { group_id }
}`,
      { t: teacherId, name },
    ),
  );
  const have = new Set(existing.items.map((r) => Number(r.group_id)));
  const fresh = groupIds.filter((g) => !have.has(g));
  if (fresh.length === 0) return 0;
  const ins = await run<{ insert_discipline?: { returning: { id: number }[] } }>(
    `mutation I($objects: [discipline_insert_input!]!) {
  insert_discipline(objects: $objects) { returning { id } }
}`,
    { objects: fresh.map((g) => ({ name, group_id: g, teacher_id: teacherId })) },
  );
  if (ins.errors) throw new Error(ins.errors.map((e) => e.message).join("; "));
  return fresh.length;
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
  const del = await run<{ delete_discipline_by_pk: { id: number } | null }>(
    `mutation D($id: Int!) { delete_discipline_by_pk(id: $id) { id } }`,
    { id: disciplineId },
  );
  if (del.errors) throw new Error(del.errors.map((e) => e.message).join("; "));
  if (!del.data?.delete_discipline_by_pk) throw new Error("Предмет не найден");
}

// ---------- Дашборд преподавателя ----------

/** Создание пары вручную: предмет — дисциплина преподавателя, дата, время, аудитория. */
export interface ClassCreateInput {
  disciplineId: number;
  date: string;
  timeStart: string;
  timeEnd: string;
  room: string;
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

  const own = await run<{ row: { teacher_id: number } | null }>(
    `query D($id: Int!) { row: discipline_by_pk(id: $id) { teacher_id } }`,
    { id: input.disciplineId },
  );
  if (own.errors || !own.data?.row) throw new Error("Дисциплина не найдена");
  if (Number(own.data.row.teacher_id) !== teacherId) throw new Error("Дисциплина не принадлежит выбранному преподавателю");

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
        },
      ],
    },
  );
  if (ins.errors) throw new Error(ins.errors.map((e) => e.message).join("; "));
}

export interface Colleague {
  id: number;
  /** роль владельца профиля: у администратора нет строки teacher */
  kind: "TEACHER" | "ADMIN";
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
  // Свою учётную запись показывать не надо: администратора в этом списке нет,
  // а преподаватель исключает себя по id.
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

  const wanted = Math.max(1, query.page ?? 1);
  let page = await fetchColleaguePage(where, size, (wanted - 1) * size, run);
  // запрошенная страница могла оказаться за пределами выборки — пересчитываем
  if (page.total > 0 && page.items.length === 0 && wanted > 1) {
    const pages = Math.ceil(page.total / size);
    page = await fetchColleaguePage(where, size, (pages - 1) * size, run);
  }

  const pages = Math.max(1, Math.ceil(page.total / size));
  // Администраторы не преподаватели, строк в teacher у них нет — добираем их
  // отдельно из app_user (роль TEACHER видит такие строки по permissions).
  const admins = await fetchAdminColleagues(run);
  return {
    items: [...page.items.map(toColleague), ...admins],
    total: page.total + admins.length,
    page: Math.min(wanted, pages),
    pages,
  };
}

interface AdminRow {
  id: number;
  avatar: string | null;
  bio: string | null;
  gift_prefs: string | null;
}

async function fetchAdminColleagues(run: Runner): Promise<Colleague[]> {
  const data = await must<{ items: AdminRow[] }>(
    await run(
      `query AdminColleagues {
  items: app_user(where: { role: { _eq: "ADMIN" } }, order_by: { id: asc }) {
    id avatar bio gift_prefs
  }
}`,
    ),
  );
  return data.items.map((a) => ({
    id: a.id,
    kind: "ADMIN" as const,
    // у администратора нет ФИО — карточка показывает роль и соцблок
    name: "Администратор",
    position: null,
    academicDegree: null,
    academicTitle: null,
    office: null,
    phone: null,
    avatar: a.avatar,
    bio: a.bio,
    giftPrefs: a.gift_prefs,
  }));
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
}

export async function getTeacherDashboard(teacherId: number, run: Runner = gql): Promise<TeacherDashboard> {
  const d = await must<{ items: { name: string; group: { id: number; name: string } }[] }>(
    await run(
      `query D($t: Int!) {
  items: discipline(where: { teacher_id: { _eq: $t } }) { name group { id name } }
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
  items: class(where: { discipline: { teacher_id: { _eq: $t } } }) {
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
  items: status(where: { present: { _eq: false }, class: { discipline: { teacher_id: { _eq: $t } } } }) {
    id
    class { date discipline { name } }
  }
}`,
      { t: teacherId },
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
  };
}

export interface GroupsOverview {
  groups: { id: number; name: string; year: number; students: { id: number; name: string }[] }[];
  /** число пропусков (present = false) на студента */
  absences: Record<number, number>;
}

export async function getGroupsOverview(run: Runner = gql): Promise<GroupsOverview> {
  const g = await must<{ items: GroupsOverview["groups"] }>(
    await run(
      `query G {
  items: study_group(order_by: { name: asc }) {
    id name year
    students(order_by: { name: asc }) { id name }
  }
}`,
    ),
  );
  const st = await must<{ items: { student_id: number }[] }>(
    await run(
      `query A {
  items: status(where: { present: { _eq: false } }) { student_id }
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

/** Сводка «предмет — группа — всего пропусков» (P2.2, чтение широкое).
 * Склейка по названию предмета внутри группы: дисциплина в схеме хранится
 * в связке с преподавателем, поэтому один предмет группы — это несколько
 * записей discipline. Группировка в JS: group_by у Constellation 0.7.1
 * не проверен (AGENTS.md, P0 п.7). */
export async function getAbsencesSummary(run: Runner = gql): Promise<AbsenceSummaryRow[]> {
  const st = await must<{
    items: { class: { discipline: { id: number; name: string; group: { id: number; name: string } } } }[];
  }>(
    await run(
      `query A {
  items: status(where: { present: { _eq: false } }) {
    class { discipline { id name group { id name } } }
  }
}`,
    ),
  );
  const tally = new Map<string, AbsenceSummaryRow>();
  for (const r of st.items) {
    const d = r.class?.discipline;
    if (!d) continue;
    const key = `${d.group.id}:${d.name}`;
    const row = tally.get(key) ?? {
      discipline: d.name,
      group_id: d.group.id,
      group: d.group.name,
      absences: 0,
    };
    row.absences += 1;
    tally.set(key, row);
  }
  return [...tally.values()];
}

// ---------- Кураторство: состав группы ведёт куратор (решение владельца) ----------

export interface CuratorGroup {
  id: number;
  name: string;
  students: { id: number; name: string; phone: string }[];
}

export async function getCuratorGroups(teacherId: number, run: Runner = gql): Promise<CuratorGroup[]> {
  const data = await must<{ items: CuratorGroup[] }>(
    await run(
      `query CG($t: Int!) {
  items: study_group(where: { curator_id: { _eq: $t } }, order_by: { name: asc }) {
    id name
    students(order_by: { name: asc }) { id name phone }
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

/** Добавление студента: учётная запись (STUDENT) — через admin secret, как во
 * входе и сессиях: права на insert в app_user роли TEACHER не даём, иначе
 * куратор мог бы создавать учётные записи вне своей группы. Сам профиль
 * студента пишется от роли TEACHER — границу групп держит permission. */
export async function curatorAddStudent(
  teacherId: number,
  groupId: number,
  name: string,
  email: string,
  run: Runner = gql,
): Promise<{ password: string }> {
  await requireCuratedGroup(run, teacherId, groupId);
  const prepared = prepareEmail(email);
  if ("error" in prepared) throw new Error(prepared.error);
  const password = generatePassword();

  const acc = await must<{ insert_app_user: { returning: { id: number }[] } }>(
    await gqlAdmin(
      `mutation A($email: String!, $hash: String!) {
  insert_app_user(objects: [{ email: $email, password_hash: $hash, role: "STUDENT" }]) {
    returning { id }
  }
}`,
      { email: prepared.email, hash: hashPassword(password) },
    ),
  );
  const userId = acc.insert_app_user.returning[0]?.id;
  if (!userId) throw new Error("Не удалось создать учётную запись");

  const ins = await run<{ insert_student?: { returning: { id: number }[] } }>(
    `mutation S($id: Int!, $name: String!, $g: Int!) {
  insert_student(objects: [{ id: $id, name: $name, group_id: $g }]) { returning { id } }
}`,
    { id: userId, name: name.trim(), g: groupId },
  );
  if (ins.errors) {
    // профиль не записался — учётку-сироту убираем обратно
    await gqlAdmin(`mutation D($id: Int!) { delete_app_user_by_pk(id: $id) { id } }`, { id: userId });
    throw new Error(ins.errors.map((e) => e.message).join("; "));
  }
  return { password };
}

export async function curatorUpdateStudent(
  teacherId: number,
  studentId: number,
  name: string,
  phone: string,
  run: Runner = gql,
): Promise<void> {
  if (!name.trim()) throw new Error("ФИО обязательно");
  const curatorId = await studentCurator(run, studentId);
  if (curatorId === null) throw new Error("Студент не найден");
  if (curatorId !== teacherId) throw new Error("Вы не куратор группы этого студента");

  const upd = await run<{ update_student_by_pk: { id: number } | null }>(
    `mutation U($id: Int!, $name: String!, $phone: String!) {
  update_student_by_pk(pk_columns: { id: $id }, _set: { name: $name, phone: $phone }) { id }
}`,
    { id: studentId, name: name.trim(), phone },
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
  // профиль ушёл — учётную запись тоже убираем (как у администратора),
  // чтобы под удалённым студентом нельзя было войти
  await gqlAdmin(`mutation DA($id: Int!) { delete_app_user_by_pk(id: $id) { id } }`, { id: studentId });
}
