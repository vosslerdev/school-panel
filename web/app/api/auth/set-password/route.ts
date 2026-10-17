import { NextRequest, NextResponse } from "next/server";

import { writeAudit } from "@/lib/audit";
import { clientIp } from "@/lib/attempt-limit";
import { clearCodeSession, readCodeSession } from "@/lib/code-session";
import { gqlAdmin } from "@/lib/graphql";
import { burnRemainingCodes } from "@/lib/login-codes";
import { hashPassword } from "@/lib/password";
import { AuthUser, startSession } from "@/lib/session";
import { validatePassword } from "@/lib/validation";

// Завершение входа по коду: преподаватель задаёт себе пароль, и только после
// этого получает обычную сессию. Cookie nm_code_auth (15 минут) выдаёт
// предыдущий маршрут /api/auth/login-code; пароль здесь ещё не задан.

const FIND_USER = `
query ById($id: Int!) {
  app_user(where: { id: { _eq: $id } }, limit: 1) {
    id email role
    teacher { name }
  }
}`;

const SET_PASSWORD = `
mutation SetPassword($id: Int!, $hash: String!) {
  update_app_user(where: { id: { _eq: $id } }, _set: { password_hash: $hash }) {
    returning { id }
  }
}`;

export async function POST(req: NextRequest) {
  const userId = await readCodeSession();
  if (!userId) {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Код входа уже недействителен — войдите заново" }] },
      { status: 401 },
    );
  }

  const body = await req.json().catch(() => ({}));
  const password = String(body.password ?? "");
  const problem = validatePassword(password, true);
  if (problem) {
    return NextResponse.json({ ok: false, errors: [{ message: problem }] }, { status: 400 });
  }

  const res = await gqlAdmin<{ app_user: { id: number; email: string; role: string; teacher: { name: string } | null }[] }>(
    FIND_USER,
    { id: userId },
  );
  const row = res.data?.app_user[0];
  if (res.errors || !row) {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Не удалось найти учётную запись" }] },
      { status: 500 },
    );
  }

  const saved = await gqlAdmin(SET_PASSWORD, { id: row.id, hash: hashPassword(password) });
  if (saved.errors) {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Не удалось сохранить пароль" }] },
      { status: 500 },
    );
  }

  // Прочие неиспользованные коды этого преподавателя больше не нужны.
  await burnRemainingCodes(row.id);
  await clearCodeSession();

  const user: AuthUser = {
    id: row.id,
    email: row.email,
    role: row.role as AuthUser["role"],
    name: row.teacher?.name ?? null,
  };
  await startSession(user, { ua: req.headers.get("user-agent") ?? undefined, ip: clientIp(req) });

  await writeAudit({ id: user.id, email: user.email }, {
    action: "password_change",
    entity: "app_user",
    entityId: user.id,
    summary: "Пароль задан при первом входе по коду",
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
    via: "code",
  });

  return NextResponse.json({ ok: true, data: { user } });
}