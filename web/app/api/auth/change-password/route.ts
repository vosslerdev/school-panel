import { NextRequest, NextResponse } from "next/server";

import { gqlAdmin } from "@/lib/graphql";
import { hashPassword, verifyPassword } from "@/lib/password";
import { AuthUser, getSession, revokeAllSessions, startSession } from "@/lib/session";
import { Role } from "@/lib/jwt";
import { maxAttempts, noteFailure, resetAttempts } from "@/lib/attempt-limit";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/validation";

// Смена пароля пользователем: без сессии нельзя. Если пароль уже задан —
// требуется подтверждение текущим; у преподавателя, вошедшего по ключу и ещё
// не имеющего пароля (password_hash NULL), поле текущего пароля не нужно.
// После смены все прочие сессии пользователя отзываются, текущая остаётся
// живой (перезаписывается новая пара токенов). Подбор текущего пароля из
// похищенной сессии ограничивается лимитом попыток на пользователя.

const ATTEMPT_LIMIT = 10;
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000;

const FIND_USER = `
query ById($id: Int!) {
  app_user(where: { id: { _eq: $id } }, limit: 1) {
    id email role name avatar deanery_id password_hash password_temporary
    teacher { name avatar }
  }
}`;

interface UserRow {
  id: number;
  email: string;
  role: string;
  name: string | null;
  avatar: string | null;
  deanery_id: number | null;
  /** NULL у преподавателя, который ещё не задал пароль вовсе */
  password_hash: string | null;
  /** пароль выдан вне экрана входа (при создании или сбросе админом) —
   *  текущий пароль для смены не требуется */
  password_temporary: boolean;
  teacher: { name: string; avatar: string | null } | null;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const currentPassword = String(body.currentPassword ?? "");
  const newPassword = String(body.newPassword ?? "");

  if (!newPassword) {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Введите новый пароль" }] },
      { status: 400 },
    );
  }
  if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
    return NextResponse.json(
      { ok: false, errors: [{ message: `Новый пароль — от ${MIN_PASSWORD_LENGTH} до ${MAX_PASSWORD_LENGTH} символов` }] },
      { status: 400 },
    );
  }

  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Не авторизован" }] },
      { status: 401 },
    );
  }

  // Ограничение перебора текущего пароля из живой сессии.
  const attemptKey = `chgpw|${session.id}`;
  if (maxAttempts(attemptKey, ATTEMPT_LIMIT, ATTEMPT_WINDOW_MS)) {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Слишком много попыток. Попробуйте позже." }] },
      { status: 429 },
    );
  }

  const res = await gqlAdmin<{ app_user: UserRow[] }>(FIND_USER, {
    id: session.id,
  });
  const row = res.data?.app_user[0];
  if (!row) {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Учётная запись не найдена" }] },
      { status: 404 },
    );
  }
  // Текущий пароль не требуется, пока он временный (выдан при создании или
  // сбросе) либо ещё не задан вовсе: сессия получена только что этим паролем.
  if (row.password_hash && !row.password_temporary) {
    if (!currentPassword || !verifyPassword(currentPassword, row.password_hash)) {
      noteFailure(attemptKey, ATTEMPT_WINDOW_MS);
      return NextResponse.json(
        { ok: false, errors: [{ message: "Текущий пароль неверный" }] },
        { status: 401 },
      );
    }
    if (currentPassword === newPassword) {
      return NextResponse.json(
        { ok: false, errors: [{ message: "Новый пароль совпадает с текущим" }] },
        { status: 400 },
      );
    }
  }
  resetAttempts(attemptKey);

  await gqlAdmin(
    `mutation SetHash($id: Int!, $hash: String!) {
      update_app_user(where: { id: { _eq: $id } }, _set: { password_hash: $hash, password_temporary: false }) {
        returning { id }
      }
    }`,
    { id: session.id, hash: hashPassword(newPassword) },
  );

  // Другие сессии выходят: украденный refresh-токен больше не работает.
  await revokeAllSessions(session.id);

  const user: AuthUser = {
    id: row.id,
    email: row.email,
    role: row.role as Role,
    name: row.teacher?.name ?? row.name,
    avatar: row.teacher?.avatar ?? row.avatar,
    deaneryId: row.deanery_id ?? undefined,
  };
  await startSession(user, { ip: req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? undefined });

  return NextResponse.json({ ok: true });
}
