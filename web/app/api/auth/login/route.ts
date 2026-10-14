import { NextRequest, NextResponse } from "next/server";

import { prepareEmail } from "@/lib/validation";
import { clientIp, maxAttempts, noteFailure, resetAttempts } from "@/lib/attempt-limit";
import { gqlAdmin } from "@/lib/graphql";
import { Role } from "@/lib/jwt";
import { hashPassword, needsRehash, verifyPassword } from "@/lib/password";
import { writeAudit } from "@/lib/audit";
import { AuthUser, startSession } from "@/lib/session";

const FIND_USER = `
query ByEmail($email: String!) {
  app_user(where: { email: { _eq: $email } }, limit: 1) {
    id email role password_hash
    teacher { name }
    student { name }
  }
}`;

const SET_PASSWORD = `
mutation SetPassword($id: Int!, $hash: String!) {
  update_app_user(where: { id: { _eq: $id } }, _set: { password_hash: $hash }) {
    returning { id }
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

const ATTEMPT_LIMIT = 10;
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const password = String(body.password ?? "");

  // Домен подставляется автоматически: достаточно ввести «ivanov».
  const prepared = prepareEmail(String(body.email ?? ""));
  if ("error" in prepared) {
    return NextResponse.json(
      { ok: false, errors: [{ message: prepared.error }] },
      { status: 400 },
    );
  }
  const email = prepared.email;

  if (!password) {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Укажите email и пароль" }] },
      { status: 400 },
    );
  }

  const attemptKey = `${email}|${clientIp(req)}`;
  if (maxAttempts(attemptKey, ATTEMPT_LIMIT, ATTEMPT_WINDOW_MS)) {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Слишком много попыток входа. Попробуйте позже." }] },
      { status: 429 },
    );
  }

  // Поиск учётной записи идёт от admin secret: пользовательского JWT ещё нет.
  const res = await gqlAdmin<{ app_user: UserRow[] }>(FIND_USER, { email });
  const row = res.data?.app_user[0];

  if (!row || !verifyPassword(password, row.password_hash)) {
    noteFailure(attemptKey);
    // Одинаковый ответ для «нет пользователя» и «неверный пароль».
    return NextResponse.json(
      { ok: false, errors: [{ message: "Неверный email или пароль" }] },
      { status: 401 },
    );
  }
  resetAttempts(attemptKey);

  // Прозрачная смена формата хеша при первом входе после внедрения scrypt.
  // Ошибка здесь не должна блокировать вход: пароль уже проверен.
  if (needsRehash(row.password_hash)) {
    const rehash = await gqlAdmin(SET_PASSWORD, { id: row.id, hash: hashPassword(password) });
    if (rehash.errors) {
      console.error("не удалось обновить формат хеша пароля", row.id, rehash.errors);
    }
  }

  const user: AuthUser = {
    id: row.id,
    email: row.email,
    role: row.role as Role,
    name: row.teacher?.name ?? row.student?.name ?? null,
  };

  await startSession(user, {
    ua: req.headers.get("user-agent") ?? undefined,
    ip: clientIp(req),
  });

  await writeAudit({ id: user.id, email: user.email }, {
    action: "login",
    entity: "app_user",
    entityId: user.id,
    summary: "Вход по паролю",
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
    via: "password",
  });

  return NextResponse.json({ ok: true, data: { user } });
}
