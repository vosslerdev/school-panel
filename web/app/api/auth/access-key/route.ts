import { NextRequest, NextResponse } from "next/server";

import { loginWithAccessKey } from "@/lib/access-keys";
import { writeAudit } from "@/lib/audit";
import { AuthUser, startSession } from "@/lib/session";

import { maxAttempts, noteFailure, clientIp } from "@/lib/attempt-limit";

// Вход преподавателя по ключу (AGENTS.md п.13) — до подключения SSO с Zitadel.
// Ключ выдаёт администратор, действует 30 дней, даёт только роль TEACHER.

const ATTEMPT_LIMIT = 20;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const key = String(body.key ?? "").trim();

  if (!key) {
    return NextResponse.json({ ok: false, errors: [{ message: "Введите ключ" }] }, { status: 400 });
  }

  const attemptKey = `key|${clientIp(req)}`;
  if (maxAttempts(attemptKey, ATTEMPT_LIMIT, ATTEMPT_WINDOW_MS)) {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Слишком много попыток. Попробуйте позже." }] },
      { status: 429 },
    );
  }

  const result = await loginWithAccessKey(key);
  if (!result.ok) {
    noteFailure(attemptKey);
    return NextResponse.json({ ok: false, errors: [{ message: result.reason }] }, { status: 401 });
  }

  const user: AuthUser = { ...result.user, role: "TEACHER" };
  await startSession(user, {
    ua: req.headers.get("user-agent") ?? undefined,
    ip: clientIp(req),
  });

  await writeAudit({ id: user.id, email: user.email }, {
    action: "login",
    entity: "app_user",
    entityId: user.id,
    summary: "Вход по ключу входа",
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
    via: "access_key",
  });

  return NextResponse.json({ ok: true, data: { user } });
}