import { NextRequest, NextResponse } from "next/server";

import { gqlAdmin } from "@/lib/graphql";
import { hashPassword, verifyPassword } from "@/lib/password";
import { AuthUser, getSession, revokeAllSessions, startSession } from "@/lib/session";
import { Role } from "@/lib/jwt";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/validation";

// Смена пароля пользователем: без сессии нельзя, без старого пароля тоже.
// После смены все прочие сессии пользователя отзываются, текущая остаётся
// живой (перезаписывается новая пара токенов).

const FIND_USER = `
query ById($id: Int!) {
  app_user(where: { id: { _eq: $id } }, limit: 1) {
    id email role password_hash
    teacher { name }
    student { name }
  }
}`;

interface UserRow {
  id: number;
  email: string;
  role: string;
  password_hash: string;
  teacher: { name: string } | null;
  student: { name: string } | null;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const currentPassword = String(body.currentPassword ?? "");
  const newPassword = String(body.newPassword ?? "");

  if (!currentPassword || !newPassword) {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Заполните оба поля" }] },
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

  const res = await gqlAdmin<{ app_user: (UserRow & { password_hash: string })[] }>(FIND_USER, {
    id: session.id,
  });
  const row = res.data?.app_user[0];
  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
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

  await gqlAdmin(
    `mutation SetHash($id: Int!, $hash: String!) {
      update_app_user(where: { id: { _eq: $id } }, _set: { password_hash: $hash }) {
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
    name: row.teacher?.name ?? row.student?.name ?? null,
  };
  await startSession(user, { ip: req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? undefined });

  return NextResponse.json({ ok: true });
}
