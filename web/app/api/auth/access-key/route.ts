import { NextRequest, NextResponse } from "next/server";

import { loginWithAccessKey } from "@/lib/access-keys";
import { writeAudit } from "@/lib/audit";
import { blockedMinutes, clientIp, maxAttempts, noteFailure, resetAttempts } from "@/lib/attempt-limit";
import { AuthUser, startSession } from "@/lib/session";

// Вход преподавателя по ключу (AGENTS.md п.13) — до подключения SSO с Zitadel.
// Ключ выдаёт администратор, действует 30 дней, даёт только роль TEACHER.

const ATTEMPT_LIMIT = 20;
const GLOBAL_ATTEMPT_LIMIT = 200;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const key = String(body.key ?? "").trim();

  if (!key) {
    return NextResponse.json({ ok: false, errors: [{ message: "Введите ключ" }] }, { status: 400 });
  }

  const attemptKeys = [`key|${clientIp(req)}`, "access-key-global"];
  if (attemptKeys.some((k) => maxAttempts(k, k === "access-key-global" ? GLOBAL_ATTEMPT_LIMIT : ATTEMPT_LIMIT, ATTEMPT_WINDOW_MS))) {
    const wait = blockedMinutes(
      attemptKeys.map((k) => ({ key: k, limit: k === "access-key-global" ? GLOBAL_ATTEMPT_LIMIT : ATTEMPT_LIMIT })),
      ATTEMPT_WINDOW_MS,
    );
    return NextResponse.json(
      { ok: false, errors: [{ message: `Слишком много попыток. Подождите ${wait} мин.` }] },
      { status: 429 },
    );
  }

  const result = await loginWithAccessKey(key);
  if (!result.ok) {
    attemptKeys.forEach((k) => noteFailure(k, ATTEMPT_WINDOW_MS));
    return NextResponse.json({ ok: false, errors: [{ message: result.reason }] }, { status: 401 });
  }
  attemptKeys.forEach((k) => resetAttempts(k));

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