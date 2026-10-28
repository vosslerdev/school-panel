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

      case "create": {
        // Проверки на сервере обязательны: клиентскую валидацию формы
        // можно обойти прямым POST-запросом в обход интерфейса.
        const data = formData(body.data);
        const problems = validateEntityData(cfg, data);
        // Дисциплина уникальна тройкой (преподаватель, название, группа):
        // constraint discipline_teacher_name_group_uq замаскировал бы отказ
        // под «internal server error» — проверяем заранее и объясняем.
        if (entity === "discipline" && problems.length === 0) {
          const dup = await gql<{ items: { id: number }[] }>(
            `query Dup($t: Int!, $n: String!, $g: Int!) {
  items: discipline(where: { teacher_id: { _eq: $t }, name: { _eq: $n }, group_id: { _eq: $g } }, limit: 1) { id }
}`,
            { t: Number(data.teacher_id), n: String(data.name ?? "").trim(), g: Number(data.group_id) },
          );
          if (dup.data?.items.length) {
            return badRequest([
              "Такой предмет у этой группы этого преподавателя уже есть",
            ]);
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
        const res = await gql<{ insert_teacher?: { returning: { id: number }[] }; insert_student?: { returning: { id: number }[] } }>(
          query,
          variables,
        );
        if (res.errors) {
          return NextResponse.json({ ok: false, errors: res.errors });
        }
        const createdId =
          res.data?.insert_teacher?.returning[0]?.id ?? res.data?.insert_student?.returning[0]?.id ?? null;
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
        const problems = validateEntityData(cfg, data);
        if (problems.length > 0) return badRequest(problems);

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

        // Профиль и учётная запись преподавателя удаляются строго по порядку:
        // сначала учётка, затем профиль. Порядок важен для DEAN_ADMIN — его
        // право delete на app_user проверяется через связь teacher (свой
        // преподаватель, ADR-001): после удаления строки профиля связь пуста
        // и проверка не пройдёт, учётка осталась бы висеть. Каскад снимает
        // технические строки (устройство, ключи, сессии).
        // Учётная запись есть только у преподавателя; профиль студента самодостаточен.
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
          }
        }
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
    const r = await gqlAdmin<{ discipline_aggregate: { aggregate: { count: number } } }>(
      `query N($t: Int!) { discipline_aggregate(where: { teacher_id: { _eq: $t } }) { aggregate { count } } }`,
      { t: id },
    );
    const n = r.data?.discipline_aggregate.aggregate.count ?? 0;
    return n > 0
      ? `У преподавателя ${n} дисциплин — переназначьте или удалите их, затем повторите удаление`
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