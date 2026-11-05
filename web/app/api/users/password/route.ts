import { NextRequest, NextResponse } from "next/server";

import { sessionActor, writeAudit } from "@/lib/audit";
import { gql } from "@/lib/graphql";
import { generateTemporaryPassword, hashPassword } from "@/lib/password";
import { getSession, revokeAllSessions } from "@/lib/session";
import { prepareEmail, validatePassword } from "@/lib/validation";

// Смена пароля учётной записи администратором (сценарий «забыли пароль» или
// выдача временного). Пользователя можно указать напрямую (user_id — это
// app_user.id == teacher.id) или найти по почте либо телефону из профиля.
// Пароль можно задать вручную или получить сгенерированный: он показывается
// один раз в ответе, в БД уходит только scrypt-хеш. Студентам пароли не
// выдаются: учётных записей у них нет (решение владельца 2026-10-15).
// Админов деканатов (DEAN_ADMIN) ищут по почте: телефона в профиле у них
// нет, а смену их пароля делает глобальный администратор.
//
// После смены все активные сессии пользователя завершаются — со старым
// паролем войти больше нельзя.
//
// Автосервис «восстановить пароль по письму/смс» не подключён: для него нет
// провайдера доставки, внешним поставщиком идентичности выбран Zitadel
// (AGENTS.md п.14, не подключён) — пока сброс только через администратора.

interface UserRow {
  id: number;
  email: string;
  role: string;
  /** ФИО администратора из app_user; у преподавателя — из строки teacher */
  name: string | null;
  teacher: { name: string; phone: string | null } | null;
}

interface PublicUser {
  id: number;
  role: string;
  name: string;
  email: string;
}

/** Нормализация телефона для сравнения: только цифры. */
const digits = (value: string): string => value.replace(/\D+/g, "");

function toPublicUser(user: UserRow): PublicUser {
  return {
    id: user.id,
    role: user.role,
    name: user.teacher?.name ?? user.name ?? user.email,
    email: user.email,
  };
}

async function loadUsers(): Promise<UserRow[]> {
  const res = await gql<{ items: UserRow[] }>(
    `query U {
  items: app_user(order_by: { id: asc }) {
    id email role name
    teacher { name phone }
  }
}`,
  );
  if (res.errors || !res.data) {
    throw new Error(res.errors?.map((e) => e.message).join("; ") ?? "Не удалось загрузить учётные записи");
  }
  return res.data.items;
}

function notFound(what: string): NextResponse {
  return NextResponse.json({ errors: [{ message: what }] }, { status: 404 });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || (session.role !== "ADMIN" && session.role !== "DEAN_ADMIN")) {
    return NextResponse.json({ errors: [{ message: "Доступ только для администратора" }] }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const action: string = body.action ?? "";
  let users: UserRow[];

  try {
    users = await loadUsers();
  } catch (e) {
    return NextResponse.json({
      errors: [{ message: e instanceof Error ? e.message : String(e) }],
    });
  }

  // --- поиск учётной записи по почте или телефону ---
  if (action === "find") {
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone : "";

    if (email) {
      const prepared = prepareEmail(email);
      if ("error" in prepared) {
        return NextResponse.json({ errors: [{ message: prepared.error }] }, { status: 400 });
      }
      const found = users.filter((u) => u.email === prepared.email);
      if (found.length !== 1) {
        return notFound(
          found.length === 0
            ? `Учётная запись с почтой ${prepared.email} не найдена`
            : "Почта соответствует нескольким учётным записям",
        );
      }
      return NextResponse.json({ data: toPublicUser(found[0]) });
    }

    if (phone.trim()) {
      const key = digits(phone);
      if (!/^\d{5,}$/.test(key)) {
        return NextResponse.json(
          { errors: [{ message: "Телефон: минимум 5 цифр, без букв" }] },
          { status: 400 },
        );
      }
      const found = users.filter((u) => digits(u.teacher?.phone ?? "") === key);
      if (found.length !== 1) {
        return notFound(
          found.length === 0
            ? "Учётная запись с таким телефоном не найдена — сверьте телефон в профиле"
            : "Телефон соответствует нескольким учётным записям — укажите почту",
        );
      }
      return NextResponse.json({ data: toPublicUser(found[0]) });
    }

    return NextResponse.json(
      { errors: [{ message: "Укажите почту или телефон учётной записи" }] },
      { status: 400 },
    );
  }

  // --- смена пароля ---
  if (action === "reset") {
    const userId = Number(body.user_id);
    const mode: "generate" | "set" = body.mode === "set" ? "set" : "generate";
    const password = typeof body.password === "string" ? body.password : "";

    const target = users.find((u) => u.id === userId);
    if (!target) {
      return notFound("Учётная запись не найдена");
    }
    // Пароль преподавателя меняет и глобальный администратор, и админ
    // деканата (в своём деканате — строки вне его отфильтрованы выше по
    // правам выборки). Пароль администратора деканата (DEAN_ADMIN) меняет
    // только глобальный администратор. Пароль глобального администратора
    // этой точкой не меняется: админ сбрасывает его скриптом
    // (scripts/create_user.py --reset), чтобы не запереть единственный
    // административный вход ошибочным значением.
    const allowed =
      target.role === "TEACHER" || (target.role === "DEAN_ADMIN" && session.role === "ADMIN");
    if (!allowed) {
      return NextResponse.json(
        {
          errors: [
            {
              message:
                target.role === "ADMIN"
                  ? "Пароль глобального администратора меняется скриптом scripts/create_user.py --reset"
                  : "Пароль администратора деканата меняет только глобальный администратор",
            },
          ],
        },
        { status: 403 },
      );
    }

    let newPassword: string;
    if (mode === "set") {
      const problem = validatePassword(password, true);
      if (problem) {
        return NextResponse.json({ errors: [{ message: problem }] }, { status: 400 });
      }
      newPassword = password;
    } else {
      newPassword = generateTemporaryPassword();
    }

    // Пароль, выданный вне экрана входа, считается временным: при следующем
    // входе пользователя встретит обязательное окно смены пароля
    // (password_temporary снимает /api/auth/change-password).
    const res = await gql<{ update_app_user: { returning: { id: number }[] } }>(
      `mutation P($id: Int!, $hash: String!) {
  update_app_user(where: { id: { _eq: $id } }, _set: { password_hash: $hash, password_temporary: true }) {
    returning { id }
  }
}`,
      { id: target.id, hash: hashPassword(newPassword) },
    );
    if (res.errors || !res.data?.update_app_user?.returning.length) {
      return NextResponse.json(
        { errors: [{ message: res.errors?.map((e) => e.message).join("; ") ?? "Пароль не изменён" }] },
        { status: 500 },
      );
    }

    // Со старым паролем и активными сессиями войти нельзя — все сессии
    // отзывается сразу после смены.
    await revokeAllSessions(target.id);
    await writeAudit(sessionActor(session), {
      action: "password_reset",
      entity: "app_user",
      entityId: target.id,
      summary: `Сброшен пароль: ${toPublicUser(target).name} (${target.email}), сессии завершены`,
    });

    return NextResponse.json({
      data: {
        user: toPublicUser(target),
        // Сгенерированный пароль видно один раз; при mode=set он не возвращается.
        password: mode === "generate" ? newPassword : undefined,
        sessions_revoked: true,
      },
    });
  }

  return NextResponse.json({ errors: [{ message: "Неизвестное действие" }] }, { status: 400 });
}