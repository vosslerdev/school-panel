import { NextRequest, NextResponse } from "next/server";

import { prepareEmail } from "@/lib/validation";
import { blockedMinutes, clientIp, maxAttempts, noteFailure, resetAttempts } from "@/lib/attempt-limit";
import { gqlAdmin } from "@/lib/graphql";
import { Role } from "@/lib/jwt";
import { hashPassword, needsRehash, verifyPassword } from "@/lib/password";
import { writeAudit } from "@/lib/audit";
import { AuthUser, startSession } from "@/lib/session";

const FIND_USER = `
query ByEmail($email: String!) {
  app_user(where: { email: { _eq: $email } }, limit: 1) {
    id email role deanery_id password_hash
    teacher { name }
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
  deanery_id: number | null;
  /** NULL у преподавателя, который вошёл по ключу и ещё не задал пароль */
  password_hash: string | null;
  teacher: { name: string } | null;
}

const ATTEMPT_LIMIT = 10;
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000;
// Дополнительные бакеты: per-IP ловит перебор с ротацией email, общий на
// эндпоинт — ротацию подменного X-Forwarded-For.
const IP_ATTEMPT_LIMIT = 30;
const GLOBAL_ATTEMPT_LIMIT = 300;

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
  const ipKey = `login-ip|${clientIp(req)}`;
  const attemptKeys = [attemptKey, ipKey, "login-global"];
  const limits: Record<string, number> = {
    [attemptKey]: ATTEMPT_LIMIT,
    [ipKey]: IP_ATTEMPT_LIMIT,
    "login-global": GLOBAL_ATTEMPT_LIMIT,
  };
  if (attemptKeys.some((k) => maxAttempts(k, limits[k], ATTEMPT_WINDOW_MS))) {
    const wait = blockedMinutes(
      attemptKeys.map((k) => ({ key: k, limit: limits[k] })),
      ATTEMPT_WINDOW_MS,
    );
    return NextResponse.json(
      { ok: false, errors: [{ message: `Слишком много попыток входа. Подождите ${wait} мин.` }] },
      { status: 429 },
    );
  }

  // Поиск учётной записи идёт от admin secret: пользовательского JWT ещё нет.
  const res = await gqlAdmin<{ app_user: UserRow[] }>(FIND_USER, { email });
  const row = res.data?.app_user[0];

  if (!row || !row.password_hash || !verifyPassword(password, row.password_hash)) {
    attemptKeys.forEach((k) => noteFailure(k, ATTEMPT_WINDOW_MS));
    // Одинаковый ответ для «нет пользователя» и «неверный пароль».
    return NextResponse.json(
      { ok: false, errors: [{ message: "Неверный email или пароль" }] },
      { status: 401 },
    );
  }
  attemptKeys.forEach((k) => resetAttempts(k));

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
    deaneryId: row.deanery_id ?? undefined,
    name: row.teacher?.name ?? null,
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
