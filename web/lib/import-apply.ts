import "server-only";

import { gqlAdmin } from "@/lib/graphql";
import { generateTemporaryPassword, hashPassword } from "@/lib/password";
import { prepareEmail } from "@/lib/validation";
import { guessYear, norm, normTime, suggestEmails, teacherMatches } from "@/lib/import-teachers";
import type { ParsedClass } from "@/lib/import-schedule";

// Сопоставление разобранного файла с базой и запись: предпросмотр (что и куда
// попадёт) и сам импорт. Маршрут только разбирает HTTP и отдаёт JSON.

interface Row {
  id: number;
  name: string;
}

export interface MatchedClass extends ParsedClass {
  group_status: "exists" | "new";
  /** год, который будет записан при создании группы */
  group_year: number;
  teacher_status: "matched" | "not_found";
  teacher_db_name?: string;
  discipline_status: "unknown" | "exists" | "new" | "blocked";
  duplicate?: boolean;
  skip_reason?: string;
}

export interface MissingTeacher {
  /** Имя ровно как в файле: «Фамилия И. О.» — создаём как есть, полное ФИО
   *  из инициалов не восстанавливаем (пол по инициалам не определить). */
  name: string;
  classes: number;
  /** Подсказка логина из транслитерации — остаётся редактируемой. */
  suggested_email: string;
}

interface ExistingClass {
  discipline_id: number;
  date: string;
  time_start: string;
  room: string | null;
  teacher_id: number | null;
  kind: string | null;
}

function classKey(c: ExistingClass): string {
  return `${c.discipline_id}|${c.date}|${normTime(c.time_start)}|${norm(c.room ?? "")}|${c.teacher_id ?? ""}|${norm(c.kind ?? "")}`;
}

function legacyClassKey(c: Omit<ExistingClass, "kind">): string {
  return `${c.discipline_id}|${c.date}|${normTime(c.time_start)}|${norm(c.room ?? "")}|${c.teacher_id ?? ""}`;
}

async function fetchExistingClasses(): Promise<ExistingClass[]> {
  const res = await gqlAdmin<{ items: ExistingClass[] }>(
    `query C { items: class { discipline_id date time_start room teacher_id kind } }`,
  );
  if (res.errors || !res.data) throw new Error(res.errors?.[0].message ?? "Ошибка запроса занятий");
  return res.data.items;
}

function existingClassSets(items: ExistingClass[]) {
  return {
    current: new Set(items.map(classKey)),
    legacy: new Set(items.filter((c) => !c.kind).map(legacyClassKey)),
  };
}

function isExistingClass(
  c: ParsedClass,
  disciplineId: number,
  teacherId: number,
  sets: ReturnType<typeof existingClassSets>,
): boolean {
  const row = {
    discipline_id: disciplineId,
    date: c.date,
    time_start: c.time_start,
    room: c.room,
    teacher_id: teacherId,
    kind: c.kind || null,
  };
  return sets.current.has(classKey(row)) || sets.legacy.has(legacyClassKey(row));
}

async function fetchRows<T extends Row = Row>(table: string, fields = "id name"): Promise<T[]> {
  const res = await gqlAdmin<{ items: T[] }>(
    `query Q { items: ${table}(order_by: { id: asc }) { ${fields} } }`,
  );
  if (res.errors || !res.data) throw new Error(res.errors?.[0].message ?? "Ошибка запроса");
  return res.data.items;
}

async function takenEmails(): Promise<Set<string>> {
  const res = await gqlAdmin<{ items: { email: string }[] }>(`query U { items: app_user { email } }`);
  return new Set(res.data?.items.map((u) => u.email) ?? []);
}

/** Предпросмотр: к какому преподавателю и группе относится каждая пара. */
export async function buildPreview(
  classes: ParsedClass[],
  years: number[] = [],
): Promise<{ matched: MatchedClass[]; missing_teachers: MissingTeacher[] }> {
  const [groups, teachers, disciplines, existingClasses] = await Promise.all([
    fetchRows("study_group"),
    fetchRows("teacher"),
    fetchRows<Row & { group_id: number }>("discipline", "id name group_id"),
    fetchExistingClasses(),
  ]);
  const groupByName = new Map(groups.map((g) => [norm(g.name), g]));
  const existing = existingClassSets(existingClasses);
  const missing = new Map<string, MissingTeacher>();
  const missingNames: string[] = [];
  const missingSeen = new Set<string>();

  const matched: MatchedClass[] = classes.map((c) => {
    const group = groupByName.get(norm(c.group_name));
    const teacher = teachers.find((t) => teacherMatches(c.teacher_name, t.name));
    const discipline = group
      ? disciplines.find((d) => norm(d.name) === norm(c.discipline_name) && d.group_id === group.id)
      : undefined;
    const duplicate = Boolean(
      group && teacher && discipline && isExistingClass(c, discipline.id, teacher.id, existing),
    );
    let discipline_status: MatchedClass["discipline_status"] = "unknown";
    let skip_reason: string | undefined;
    if (!teacher) {
      discipline_status = "blocked";
      if (c.teacher_name.trim()) {
        skip_reason = `Преподаватель «${c.teacher_name}» не найден — отметьте его для добавления`;
        const key = norm(c.teacher_name);
        if (!missingSeen.has(key)) {
          missingSeen.add(key);
          missingNames.push(c.teacher_name);
        }
      } else {
        skip_reason = "в файле не указан преподаватель";
      }
    } else {
      discipline_status = discipline ? "exists" : "new";
      if (duplicate) skip_reason = "Эта пара уже загружена";
    }
    return {
      ...c,
      group_status: group ? "exists" : "new",
      group_year: guessYear(c.group_name, c.course, years),
      teacher_status: teacher ? "matched" : "not_found",
      teacher_db_name: teacher?.name,
      discipline_status,
      duplicate,
      skip_reason,
    };
  });

  // Подсказки считаем после обхода: логины уникальны среди занятых
  const suggestions = suggestEmails(missingNames, await takenEmails());
  for (const key of missingSeen) {
    // имя для показа берём в исходном виде из первой встречи
    const name = missingNames.find((n) => norm(n) === key) ?? key;
    missing.set(key, {
      name,
      classes: classes.filter((c) => norm(c.teacher_name) === key).length,
      suggested_email: suggestions.get(key) ?? "",
    });
  }
  return { matched, missing_teachers: [...missing.values()] };
}

export interface ApplyInput {
  classes: (ParsedClass & { group_year?: number })[];
  /** Преподаватели, отмеченные в предпросмотре: имя — ровно как в файле,
   *  учётная запись без входа по паролю (вход — по ключу выдачи доступа). */
  createTeachers: { name: string; email: string }[];
  /** ADR-001: деканат для создаваемых групп — DEAN_ADMIN всегда свой
   *  (маршрут берёт его из сессии), ADMIN выбирает в UI. */
  deaneryId: number;
}

export interface ApplyResult {
  created_classes: number;
  created_disciplines: number;
  created_teachers: number;
  created_groups: number;
  duplicates: number;
  blocked: { date: string; group: string; reason: string }[];
  /** показывается один раз: email + ключ входа новых преподавателей */
  credentials: { name: string; email: string; password: string }[];
}

async function assertNotRepeatedSchedule(classes: ParsedClass[]): Promise<void> {
  if (classes.length === 0) return;
  const [groups, teachers, disciplines, existingClasses] = await Promise.all([
    fetchRows("study_group"),
    fetchRows("teacher"),
    fetchRows<Row & { group_id: number }>("discipline", "id name group_id"),
    fetchExistingClasses(),
  ]);
  const groupByName = new Map(groups.map((g) => [norm(g.name), g]));
  const existing = existingClassSets(existingClasses);
  const repeated = classes.every((c) => {
    const group = groupByName.get(norm(c.group_name));
    const teacher = teachers.find((t) => teacherMatches(c.teacher_name, t.name));
    const discipline = group
      ? disciplines.find((d) => d.group_id === group.id && norm(d.name) === norm(c.discipline_name))
      : undefined;
    return Boolean(group && teacher && discipline && isExistingClass(c, discipline.id, teacher.id, existing));
  });
  if (repeated) {
    throw new Error("Это расписание уже загружено: все пары из файла есть в системе. Повторный импорт отменён.");
  }
}

export async function applyImport({ classes, createTeachers, deaneryId }: ApplyInput): Promise<ApplyResult> {
  await assertNotRepeatedSchedule(classes);
  const groups = await fetchRows("study_group");
  const teachers = await fetchRows("teacher");
  const groupByName = new Map(groups.map((g) => [norm(g.name), g]));

  let created_groups = 0;
  let created_disciplines = 0;
  let created_teachers = 0;
  let created_classes = 0;
  let duplicates = 0;
  const credentials: ApplyResult["credentials"] = [];
  const blocked: ApplyResult["blocked"] = [];

  // Результаты создания преподавателей: имя из файла → строка базы либо причина
  // отказа (почта занята и т.п.). Ошибка блокирует только строки этого
  // преподавателя, остальной импорт продолжается.
  const teacherOutcome = new Map<string, Row | string>();
  const taken = await takenEmails();
  const suggestions = suggestEmails(
    createTeachers.map((r) => String(r?.name ?? "")),
    taken,
  );

  for (const request of createTeachers) {
    const name = String(request?.name ?? "").trim();
    // почта не передана (админ очистил поле) — берём подсказку логина
    const prepared = prepareEmail(String(request?.email ?? "") || (suggestions.get(norm(name)) ?? ""));
    if (!name) continue;
    if ("error" in prepared) {
      teacherOutcome.set(norm(name), prepared.error);
      continue;
    }
    if (taken.has(prepared.email)) {
      teacherOutcome.set(norm(name), `почта ${prepared.email} уже занята`);
      continue;
    }
    taken.add(prepared.email);

    // Временный пароль (решение владельца 2026-10-21): преподаватель входит
    // по нему и сразу задаёт свой — модальное окно смены пароля.
    const temporaryPassword = generateTemporaryPassword();
    const res = await gqlAdmin<{ items: { returning: { id: number; name: string }[] } }>(
      `mutation T($name: String!, $email: String!, $hash: String!) {
  items: insert_teacher(objects: [{
    name: $name,
    position: "Преподаватель",
    academic_degree: "",
    academic_title: "",
    user: { data: { email: $email, password_hash: $hash, password_temporary: true, role: "TEACHER" } }
  }]) { returning { id name } }
}`,
      { name, email: prepared.email, hash: hashPassword(temporaryPassword) },
    );
    const row = res.data?.items.returning[0];
    if (res.errors || !row) {
      teacherOutcome.set(
        norm(name),
        res.errors?.map((e) => e.message).join("; ") ?? "не удалось создать преподавателя",
      );
      continue;
    }
    // Пароль собирается по ходу цикла: показывается один раз в отчёте импорта
    credentials.push({ name: row.name, email: prepared.email, password: temporaryPassword });
    teacherOutcome.set(norm(name), row);
    teachers.push(row);
    created_teachers++;
  }

  const existing = existingClassSets(await fetchExistingClasses());
  const classKeys = existing.current;
  // У пар, импортированных до появления class.kind, тип неизвестен. Такая
  // историческая запись считается дублём того же ведущего в том же слоте.
  const legacyClassKeys = existing.legacy;

  const disciplineByPair = new Map<string, number>();
  const disciplineMeta = await gqlAdmin<{
    items: { id: number; name: string; group_id: number }[];
  }>(`query D { items: discipline { id name group_id } }`);
  if (disciplineMeta.errors || !disciplineMeta.data) {
    throw new Error(disciplineMeta.errors?.[0].message ?? "Ошибка запроса дисциплин");
  }
  for (const d of disciplineMeta.data.items) {
    disciplineByPair.set(`${norm(d.name)}|${d.group_id}`, d.id);
  }

  const assignments = new Map<string, boolean>();
  const assignmentMeta = await gqlAdmin<{
    items: { discipline_id: number; teacher_id: number; teaches_lab: boolean }[];
  }>(`query A { items: discipline_teacher { discipline_id teacher_id teaches_lab } }`);
  if (assignmentMeta.errors || !assignmentMeta.data) {
    throw new Error(assignmentMeta.errors?.[0].message ?? "Ошибка запроса назначений");
  }
  for (const a of assignmentMeta.data.items) {
    assignments.set(`${a.discipline_id}|${a.teacher_id}`, a.teaches_lab);
  }

  for (const c of classes) {
    let gid = groupByName.get(norm(c.group_name))?.id;
    if (!gid) {
      const year = c.group_year ?? 2000 + (parseInt(c.group_name, 10) % 100 || 0);
      const res = await gqlAdmin<{ row: Row }>(
        `mutation I($name: String!, $year: Int!, $deanery: Int!) {
  row: insert_study_group_one(object: { name: $name, year: $year, deanery_id: $deanery }) { id name }
}`,
        { name: c.group_name, year, deanery: deaneryId },
      );
      if (res.errors || !res.data) {
        throw new Error(res.errors?.[0].message ?? "Ошибка создания группы");
      }
      groupByName.set(norm(res.data.row.name), res.data.row);
      gid = res.data.row.id;
      created_groups++;
    }

    const teacher = teachers.find((t) => teacherMatches(c.teacher_name, t.name));
    if (!teacher) {
      const outcome = teacherOutcome.get(norm(c.teacher_name));
      blocked.push({
        date: c.date,
        group: c.group_name,
        reason:
          outcome === undefined
            ? `преподаватель «${c.teacher_name}» не найден`
            : typeof outcome === "string"
              ? outcome
              : `преподаватель «${outcome.name}» создан, но не найден повторно`,
      });
      continue;
    }

    const dkey = `${norm(c.discipline_name)}|${gid}`;
    let did = disciplineByPair.get(dkey);
    if (!did) {
      const res = await gqlAdmin<{ row: Row }>(
        `mutation I($name: String!, $t: Int!, $g: Int!) {
  row: insert_discipline_one(object: { name: $name, teacher_id: $t, group_id: $g }) { id name }
}`,
        { name: c.discipline_name, t: teacher.id, g: gid },
      );
      if (res.errors || !res.data) {
        throw new Error(res.errors?.[0].message ?? "Ошибка создания дисциплины");
      }
      disciplineByPair.set(dkey, res.data.row.id);
      did = res.data.row.id;
      created_disciplines++;
    }

    const akey = `${did}|${teacher.id}`;
    const teachesLab = norm(c.kind).startsWith("лаб");
    const hadAssignment = assignments.has(akey);
    if (!hadAssignment || (teachesLab && !assignments.get(akey))) {
      const res = hadAssignment
        ? await gqlAdmin(
            `mutation A($d: Int!, $t: Int!) {
  update_discipline_teacher_by_pk(pk_columns: { discipline_id: $d, teacher_id: $t }, _set: { teaches_lab: true }) { discipline_id }
}`,
            { d: did, t: teacher.id },
          )
        : await gqlAdmin(
            `mutation A($d: Int!, $t: Int!, $lab: Boolean!) {
  insert_discipline_teacher_one(object: { discipline_id: $d, teacher_id: $t, teaches_lab: $lab }) { discipline_id }
}`,
            { d: did, t: teacher.id, lab: teachesLab },
          );
      if (res.errors) throw new Error(res.errors[0].message);
      assignments.set(akey, teachesLab || Boolean(assignments.get(akey)));
    }

    const kind = String(c.kind ?? "").trim() || null;
    const classRow = { discipline_id: did, date: c.date, time_start: c.time_start, room: c.room, teacher_id: teacher.id, kind };
    const ckey = classKey(classRow);
    const legacyKey = legacyClassKey(classRow);
    if (classKeys.has(ckey) || legacyClassKeys.has(legacyKey)) {
      duplicates++;
      continue;
    }
    const res = await gqlAdmin(
      `mutation I($d: Int!, $date: date!, $s: time!, $e: time!, $r: String!, $t: Int!, $kind: String) {
  insert_class_one(object: { discipline_id: $d, date: $date, time_start: $s, time_end: $e, room: $r, teacher_id: $t, kind: $kind }) { id }
}`,
      { d: did, date: c.date, s: c.time_start, e: c.time_end, r: c.room, t: teacher.id, kind },
    );
    if (res.errors) throw new Error(res.errors[0].message);
    classKeys.add(ckey);
    created_classes++;
  }

  return {
    created_classes,
    created_disciplines,
    created_teachers,
    created_groups,
    duplicates,
    blocked,
    credentials,
  };
}