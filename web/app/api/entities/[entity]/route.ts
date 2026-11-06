import { NextRequest, NextResponse } from "next/server";

import {
  EntityKey,
  buildCreateMutation,
  buildDeleteMutation,
  buildGetQuery,
  buildListQuery,
  buildOptionsQuery,
  buildUpdateMutation,
  buildWhere,
  ENTITIES,
  isEntityKey,
  ListResult,
  Option,
  PAGE_SIZE,
  type Row,
} from "@/lib/entities";

import { prepareEmail, validateEntityData } from "@/lib/validation";

import { sessionActor, writeAudit } from "@/lib/audit";
import { gql, gqlAdmin } from "@/lib/graphql";
import { generateTemporaryPassword, hashPassword } from "@/lib/password";
import { getSession } from "@/lib/session";

interface RouteParams {
  params: Promise<{ entity: string }>;
}

/** Ошибки валидации формы -> единый ответ клиенту. */
function badRequest(errors: string[]) {
  return NextResponse.json({ ok: false, errors: errors.map((message) => ({ message })) }, { status: 400 });
}

interface DisciplineTeacherInput {
  teacher_id: number;
  teaches_lab: boolean;
}

function parseDisciplineTeachers(raw: unknown, fallback: unknown): DisciplineTeacherInput[] {
  const source = Array.isArray(raw) ? raw : [{ teacher_id: fallback, teaches_lab: false }];
  const teachers = source.map((value) => {
    const item = value && typeof value === "object" ? value as Record<string, unknown> : {};
    const teacherId = Number(item.teacher_id);
    if (!Number.isInteger(teacherId) || teacherId <= 0) throw new Error("Выберите хотя бы одного преподавателя");
    return { teacher_id: teacherId, teaches_lab: Boolean(item.teaches_lab) };
  });
  if (teachers.length === 0) throw new Error("Выберите хотя бы одного преподавателя");
  if (new Set(teachers.map((t) => t.teacher_id)).size !== teachers.length) {
    throw new Error("Один преподаватель не может быть добавлен дважды");
  }
  return teachers;
}

async function syncDisciplineTeachers(disciplineId: number, teachers: DisciplineTeacherInput[]): Promise<void> {
  const currentResult = await gql<{
    items: { teacher_id: number; teaches_lab: boolean }[];
  }>(
    `query A($d: Int!) {
  items: discipline_teacher(where: { discipline_id: { _eq: $d } }) { teacher_id teaches_lab }
}`,
    { d: disciplineId },
  );
  if (currentResult.errors || !currentResult.data) {
    throw new Error(currentResult.errors?.[0].message ?? "Не удалось прочитать назначения преподавателей");
  }
  const current = new Map(currentResult.data.items.map((a) => [a.teacher_id, a.teaches_lab]));
  const desired = new Set(teachers.map((t) => t.teacher_id));

  for (const teacher of teachers) {
    if (!current.has(teacher.teacher_id)) {
      const res = await gql(
        `mutation A($d: Int!, $t: Int!, $lab: Boolean!) {
  insert_discipline_teacher_one(object: { discipline_id: $d, teacher_id: $t, teaches_lab: $lab }) { discipline_id }
}`,
        { d: disciplineId, t: teacher.teacher_id, lab: teacher.teaches_lab },
      );
      if (res.errors) throw new Error(res.errors[0].message);
    } else if (current.get(teacher.teacher_id) !== teacher.teaches_lab) {
      const res = await gql(
        `mutation A($d: Int!, $t: Int!, $lab: Boolean!) {
  update_discipline_teacher_by_pk(pk_columns: { discipline_id: $d, teacher_id: $t }, _set: { teaches_lab: $lab }) { discipline_id }
}`,
        { d: disciplineId, t: teacher.teacher_id, lab: teacher.teaches_lab },
      );
      if (res.errors) throw new Error(res.errors[0].message);
    }
  }

  for (const teacherId of current.keys()) {
    if (desired.has(teacherId)) continue;
    const res = await gql(
      `mutation A($d: Int!, $t: Int!) {
  delete_discipline_teacher_by_pk(discipline_id: $d, teacher_id: $t) { discipline_id }
}`,
      { d: disciplineId, t: teacherId },
    );
    if (res.errors) throw new Error(res.errors[0].message);
  }
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  // Запросы идут от роли пользователя (JWT в cookie), а не от admin secret:
  // границы доступа задают permissions роли в Hasura metadata.
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, errors: [{ message: "Не авторизован" }] }, { status: 401 });
  }
  // ADMIN и DEAN_ADMIN (ADR-001): границу данных задаёт не этот гейт, а
  // permissions роли в Hasura — DEAN_ADMIN видит и правит только свой деканат
  if (session.role !== "ADMIN" && session.role !== "DEAN_ADMIN") {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Недостаточно прав" }] },
      { status: 403 },
    );
  }

  const { entity } = await params;
  if (!isEntityKey(entity)) {
    return NextResponse.json({ ok: false, errors: [{ message: "Неизвестная сущность" }] });
  }
  const cfg = ENTITIES[entity];
  const body = await req.json().catch(() => ({}));
  const action: string = body.action ?? "";
  // Поля формы приходят строками, но прямой POST может принести числа и null —
  // приводим к строке, чтобы валидация и сборка переменных не падали.
  const formData = (raw: unknown): Record<string, string> =>
    Object.fromEntries(
      Object.entries((raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>).map(
        ([key, value]) => [key, value === null || value === undefined ? "" : String(value)],
      ),
    );

  try {
    switch (action) {
      case "list": {
        const where = buildWhere(cfg, {
          search: body.search,
          page: body.page,
          filters: body.filters,
        });
        const page = Math.max(0, Number(body.page ?? 0));
        const res = await gql<{
          items: Row[];
          total: { aggregate: { count: number } };
        }>(buildListQuery(cfg), { limit: PAGE_SIZE, offset: page * PAGE_SIZE, where });
        if (res.data) {
          return NextResponse.json({
            data: { items: res.data.items, total: res.data.total.aggregate.count } satisfies ListResult,
          });
        }
        return NextResponse.json({ errors: res.errors });
      }

      case "get": {
        const res = await gql<{ row: Row | null }>(buildGetQuery(cfg), {
          id: Number(body.id),
        });
        return NextResponse.json(res);
      }

      case "options": {
        const ref: string = body.ref ?? "";
        if (!isEntityKey(ref)) {
          return NextResponse.json({ ok: false, errors: [{ message: "Неизвестная сущность" }] });
        }
        const res = await gql<{ items: Option[] }>(buildOptionsQuery(ref));
        return NextResponse.json(res);
      }

      case "student_stats": {
        if (entity !== "student") return badRequest(["Сводка доступна только для студентов"]);
        const groupsResult = await gql<{
          items: { id: number; name: string; status: "active" | "graduated" }[];
        }>(`query StudentGroups {
  items: study_group(limit: 1000, order_by: { name: asc }) { id name status }
}`);
        if (groupsResult.errors) return NextResponse.json({ errors: groupsResult.errors });

        const groups = groupsResult.data?.items ?? [];
        const groupCounts = groups.map((group) => `
  group_${group.id}: student_aggregate(where: { group_id: { _eq: ${group.id} } }) {
    aggregate { count }
  }`).join("");
        const statsResult = await gql<Record<string, { aggregate: { count: number } }>>(`query StudentStats {
  total: student_aggregate { aggregate { count } }
  active: student_aggregate(where: { status: { _eq: "active" } }) { aggregate { count } }
  archived: student_aggregate(where: { status: { _eq: "archived" } }) { aggregate { count } }
  ${groupCounts}
}`);
        if (statsResult.errors || !statsResult.data) {
          return NextResponse.json({ errors: statsResult.errors });
        }
        return NextResponse.json({
          data: {
            total: statsResult.data.total.aggregate.count,
            active: statsResult.data.active.aggregate.count,
            archived: statsResult.data.archived.aggregate.count,
            groups: groups.map((group) => ({
              ...group,
              count: statsResult.data![`group_${group.id}`]?.aggregate.count ?? 0,
            })),
          },
        });
      }

      case "bulk_create": {
        if (entity !== "student") return badRequest(["Массовое добавление доступно только для студентов"]);
        const groupId = Number(body.group_id);
        const rawStudents: unknown[] = Array.isArray(body.students) ? body.students : [];
        if (!Number.isInteger(groupId) || groupId <= 0) return badRequest(["Выберите группу"]);
        if (rawStudents.length === 0) return badRequest(["Вставьте хотя бы одно ФИО"]);
        if (rawStudents.length > 200) return badRequest(["Добавляйте не больше 200 студентов за один раз"]);

        const students = rawStudents.map((raw: unknown) => {
          const data = formData(raw);
          return { name: data.name.trim(), phone: data.phone?.trim() ?? "" };
        });
        const problems = students.flatMap((student, index) =>
          validateEntityData(cfg, {
            name: student.name,
            phone: student.phone,
            group_id: String(groupId),
            status: "active",
          }).map((message) => `Строка ${index + 1}: ${message}`),
        );
        if (problems.length > 0) return badRequest(problems);

        const res = await gql<{ insert_student: { returning: { id: number }[] } }>(
          `mutation BulkCreateStudents($objects: [student_insert_input!]!) {
  insert_student(objects: $objects) { returning { id } }
}`,
          {
            objects: students.map((student) => ({
              name: student.name,
              phone: student.phone,
              group_id: groupId,
              status: "active",
            })),
          },
        );
        if (res.errors) return NextResponse.json({ ok: false, errors: res.errors });
        const count = res.data?.insert_student.returning.length ?? 0;
        await writeAudit(sessionActor(session), {
          action: "create",
          entity,
          summary: `Массовое добавление: студентов ${count}, группа #${groupId}`,
          meta: { count, group_id: groupId },
        });
        return NextResponse.json({ ok: true, data: { count } });
      }

      case "graduate_group": {
        if (entity !== "student") return badRequest(["Выпуск группы доступен только для студентов"]);
        const groupId = Number(body.group_id);
        const status = body.status === "graduated" ? "graduated" : body.status === "active" ? "active" : "";
        if (!Number.isInteger(groupId) || groupId <= 0) return badRequest(["Выберите группу"]);
        if (!status) return badRequest(["Недопустимый статус группы"]);

        // Границу доступа задаёт role permission: DEAN_ADMIN увидит только
        // группу своего деканата, чужая вернёт null как «не найдена».
        const groupRes = await gql<{ item: { id: number; name: string } | null }>(
          `query GroupForGraduation($id: Int!) {
  item: study_group_by_pk(id: $id) { id name }
}`,
          { id: groupId },
        );
        if (groupRes.errors) return NextResponse.json({ ok: false, errors: groupRes.errors });
        if (!groupRes.data?.item) return badRequest(["Группа не найдена"]);
        const groupName = groupRes.data.item.name;

        // Выпуск: группа -> graduated, её действующие студенты -> archived.
        // Отметки посещаемости не трогаем — история остаётся полностью.
        const res = await gql<{ update_study_group: { affected_rows: number } }>(
          `mutation SetGroupStatus($id: Int!, $status: String!) {
  update_study_group(where: { id: { _eq: $id } }, _set: { status: $status }) { affected_rows }
}`,
          { id: groupId, status },
        );
        if (res.errors) return NextResponse.json({ ok: false, errors: res.errors });

        let archived = 0;
        if (status === "graduated") {
          const arch = await gql<{ update_student: { affected_rows: number } }>(
            `mutation ArchiveGroupStudents($id: Int!) {
  update_student(
    where: { group_id: { _eq: $id }, status: { _eq: "active" } }
    _set: { status: "archived" }
  ) { affected_rows }
}`,
            { id: groupId },
          );
          if (arch.errors) return NextResponse.json({ ok: false, errors: arch.errors });
          archived = arch.data?.update_student.affected_rows ?? 0;
        }

        // Возврат в работу возвращает только группу: студенты остаются в
        // архиве, куратор восстанавливает нужных по одному.
        await writeAudit(sessionActor(session), {
          action: "update",
          entity: "study_group",
          entityId: groupId,
          summary:
            status === "graduated"
              ? `Выпуск: группа «${groupName}» выпущена, студентов в архив — ${archived}`
              : `Группа «${groupName}» возвращена в работу`,
          meta: { group_id: groupId, group_status: status, students_archived: archived },
        });
        return NextResponse.json({ ok: true, data: { groupId, status, archived, name: groupName } });
      }

      case "create": {
        // Проверки на сервере обязательны: клиентскую валидацию формы
        // можно обойти прямым POST-запросом в обход интерфейса.
        const data = formData(body.data);
        let disciplineTeachers: DisciplineTeacherInput[] = [];
        if (entity === "discipline") {
          try {
            disciplineTeachers = parseDisciplineTeachers(body.teachers, data.teacher_id);
            data.teacher_id = String(disciplineTeachers[0].teacher_id);
          } catch (e) {
            return badRequest([e instanceof Error ? e.message : String(e)]);
          }
        }
        const problems = validateEntityData(cfg, data);
        if (entity === "discipline" && problems.length === 0) {
          const dup = await gql<{ items: { id: number }[] }>(
            `query Dup($n: String!, $g: Int!) {
  items: discipline(where: { name: { _eq: $n }, group_id: { _eq: $g } }, limit: 1) { id }
}`,
            { n: String(data.name ?? "").trim(), g: Number(data.group_id) },
          );
          if (dup.data?.items.length) {
            return badRequest(["Такой предмет у этой группы уже есть"]);
          }
        }
        let email = "";
        if (cfg.userLinked) {
          const prepared = prepareEmail(data.email ?? "");
          if ("error" in prepared) problems.push(prepared.error);
          else email = prepared.email;
          // Учетной записи сразу назначается временный пароль (решение
          // владельца 2026-10-21): сервер генерирует его ниже и возвращает
          // один раз; после первого входа преподаватель обязан задать свой.
        }
        if (problems.length > 0) return badRequest(problems);

        const normalized = cfg.userLinked ? { ...data, email } : data;
        const { query, buildVariables } = buildCreateMutation(cfg);
        // Временный пароль генерируется здесь и возвращается администратору
        // один раз; в БД уходит только scrypt-хеш и флаг password_temporary.
        const temporaryPassword = cfg.userLinked ? generateTemporaryPassword() : "";
        const variables = cfg.userLinked
          ? buildVariables(normalized, hashPassword(temporaryPassword), true)
          : buildVariables(normalized);
        const res = await gql<{
          insert_teacher?: { returning: { id: number }[] };
          insert_student?: { returning: { id: number }[] };
          insert_discipline?: { returning: { id: number }[] };
        }>(query, variables);
        if (res.errors) {
          return NextResponse.json({ ok: false, errors: res.errors });
        }
        const createdId =
          res.data?.insert_teacher?.returning[0]?.id ??
          res.data?.insert_student?.returning[0]?.id ??
          res.data?.insert_discipline?.returning[0]?.id ??
          null;
        if (entity === "discipline" && createdId !== null) {
          await syncDisciplineTeachers(createdId, disciplineTeachers);
        }
        await writeAudit(sessionActor(session), {
          action: "create",
          entity,
          entityId: createdId,
          summary: `Создание: ${cfg.title.toLowerCase()} ${normalized[cfg.labelField] ?? ""}`.trim(),
        });

        let generatedPassword: string | undefined;
        if (cfg.userLinked && createdId !== null) {
          generatedPassword = temporaryPassword;
          await writeAudit(sessionActor(session), {
            action: "password_reset",
            entity: "teacher",
            entityId: createdId,
            summary: "Выдан временный пароль преподавателю",
          });
        }
        return NextResponse.json({ ok: true, data: res.data, generatedPassword });
      }

      case "update": {
        const data = formData(body.data);
        let disciplineTeachers: DisciplineTeacherInput[] = [];
        if (entity === "discipline") {
          try {
            disciplineTeachers = parseDisciplineTeachers(body.teachers, data.teacher_id);
            data.teacher_id = String(disciplineTeachers[0].teacher_id);
          } catch (e) {
            return badRequest([e instanceof Error ? e.message : String(e)]);
          }
        }
        const problems = validateEntityData(cfg, data);
        if (problems.length > 0) return badRequest(problems);
        if (entity === "discipline") {
          const dup = await gql<{ items: { id: number }[] }>(
            `query Dup($id: Int!, $n: String!, $g: Int!) {
  items: discipline(where: { id: { _neq: $id }, name: { _eq: $n }, group_id: { _eq: $g } }, limit: 1) { id }
}`,
            { id: Number(body.id), n: String(data.name ?? "").trim(), g: Number(data.group_id) },
          );
          if (dup.data?.items.length) return badRequest(["Такой предмет у этой группы уже есть"]);
        }

        const variables = {
          id: Number(body.id),
          ...Object.fromEntries(
            cfg.fields.map((f) => {
              const raw = data[f.name];
              return [
                f.name,
                raw === undefined || raw === ""
                  ? null
                  : f.type === "number" || f.type === "select"
                    ? Number(raw)
                    : raw,
              ];
            }),
          ),
        };
        const res = await gql(buildUpdateMutation(cfg), variables);
        if (res.errors) return NextResponse.json(res);
        if (entity === "discipline") {
          await syncDisciplineTeachers(Number(body.id), disciplineTeachers);
        }
        await writeAudit(sessionActor(session), {
          action: "update",
          entity,
          entityId: Number(body.id),
          summary: `Изменение: ${cfg.title.toLowerCase()} ${String(data[cfg.labelField] ?? "").trim() || `#${body.id}`}`.trim(),
          meta: { changed: Object.keys(data) },
        });
        return NextResponse.json(res);
      }

      case "delete": {
        const id = Number(body.id);

        // Учебные данные не каскадируются сознательно: дисциплины и занятия
        // должны быть переназначены или удалены администратором заранее.
        // Constellation маскирует FK-нарушение под «internal server error»,
        // поэтому проверяем зависимости заранее и объясняем по-человечески.
        const guard = await dependentsCount(cfg, id);
        if (guard !== null) {
          return NextResponse.json(
            { ok: false, errors: [{ message: guard }] },
            { status: 409 },
          );
        }

        // Сначала удаляем учётную запись: право DEAN_ADMIN на неё проверяется
        // через ещё существующий профиль teacher (ADR-001). FK teacher → app_user
        // каскадно удаляет профиль и технические строки вслед за учётной записью.
        // Учётная запись есть только у преподавателя; профиль студента самодостаточен.
        let accountDeleted = false;
        if (cfg.userLinked) {
          const account = await gql<{ delete_app_user_by_pk?: { id: number } | null }>(
            `mutation Del($id: Int!) { delete_app_user_by_pk(id: $id) { id } }`,
            { id },
          );
          if (account.errors) {
            return NextResponse.json(account);
          }
          if (!account.data?.delete_app_user_by_pk) {
            // не удалилась: либо прав нет (чужой преподаватель у DEAN_ADMIN),
            // либо учётки вовсе нет — различаем, чтобы не блокировать удаление
            // профиля-сироты (исторические данные)
            const exists = await gqlAdmin<{ app_user_by_pk?: { id: number } | null }>(
              `query Acc($id: Int!) { app_user_by_pk(id: $id) { id } }`,
              { id },
            );
            if (exists.data?.app_user_by_pk) {
              return NextResponse.json(
                { ok: false, errors: [{ message: "Недостаточно прав на удаление этой учётной записи" }] },
                { status: 403 },
              );
            }
          } else {
            accountDeleted = true;
          }
        }
        if (!accountDeleted) {
          const profile = await gql<{ delete_teacher_by_pk?: Row | null; delete_student_by_pk?: Row | null }>(
            buildDeleteMutation(cfg),
            { id },
          );
          if (profile.errors) {
            return NextResponse.json({
              ok: false,
              errors: [{ message: friendlyDeleteError(profile.errors) }],
            });
          }
          if (!profile.data || (!profile.data.delete_teacher_by_pk && !profile.data.delete_student_by_pk)) {
            return NextResponse.json({ ok: false, errors: [{ message: "Профиль не найден" }], status: 404 });
          }
        }
        await writeAudit(sessionActor(session), {
          action: "delete",
          entity,
          entityId: id,
          summary: `Удаление: ${cfg.title.toLowerCase()} #${id}`,
        });
        return NextResponse.json({ data: { ok: true } });
      }

        default:
        return NextResponse.json({ ok: false, errors: [{ message: "Неизвестное действие" }] });
    }
  } catch (e) {
    // Раньше необработанная ошибка отдавала 500 с пустым телом — в интерфейсе
    // это выглядело как «ничего не произошло». Теперь причина видна.
    const message = e instanceof Error ? e.message : String(e);
    console.error(`entities/${entity}: ${action} —`, e);
    return NextResponse.json({ ok: false, errors: [{ message: `Сбой сервера: ${message}` }] }, { status: 500 });
  }
}


/** Счётчик зависимостей, мешающих удалению профиля; null — удалять можно. */
async function dependentsCount(cfg: { key: EntityKey; table: string }, id: number): Promise<string | null> {
  if (cfg.key === "teacher") {
    const r = await gqlAdmin<{
      owned: { aggregate: { count: number } };
      assigned: { aggregate: { count: number } };
    }>(
      `query N($t: Int!) {
  owned: discipline_aggregate(where: { teacher_id: { _eq: $t } }) { aggregate { count } }
  assigned: discipline_teacher_aggregate(where: { teacher_id: { _eq: $t } }) { aggregate { count } }
}`,
      { t: id },
    );
    const n = r.data?.assigned.aggregate.count || r.data?.owned.aggregate.count || 0;
    return n > 0
      ? `У преподавателя ${n} назначений на дисциплины — снимите их, затем повторите удаление`
      : null;
  }
  if (cfg.key === "student") {
    const r = await gqlAdmin<{ status_aggregate: { aggregate: { count: number } } }>(
      `query N($s: Int!) { status_aggregate(where: { student_id: { _eq: $s } }) { aggregate { count } } }`,
      { s: id },
    );
    const n = r.data?.status_aggregate.aggregate.count ?? 0;
    return n > 0
      ? `У студента ${n} отметок посещаемости — сначала удалите их (это учебные данные)`
      : null;
  }
  return null;
}

/** FK-ошибки Constellation маскирует под внутреннюю — даём понятный текст. */
function friendlyDeleteError(errors: { message: string }[]): string {
  const text = errors.map((e) => e.message).join("; ");
  if (text.includes("internal server error")) {
    return "Удаление заблокировано: от профиля остались зависимые записи (например, устройство или дисциплины)";
  }
  return text;
}