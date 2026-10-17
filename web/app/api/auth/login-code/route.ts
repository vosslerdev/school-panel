import { NextRequest, NextResponse } from "next/server";

import { writeAudit } from "@/lib/audit";
import { clientIp, blockedMinutes, maxAttempts, noteFailure, resetAttempts } from "@/lib/attempt-limit";
import { issueCodeSession } from "@/lib/code-session";
import { loginWithCode, normalizeCode } from "@/lib/login-codes";

// Вход преподавателя по одноразовому шестизначному коду (решение владельца
// 2026-10-15). Код выдаёт администратор при создании преподавателя, действует
// 24 часа и сгорает после первого входа: полноценную сессию не выдаём —
// отвечаем, что дальше надо задать пароль (страница /auth/set-password).

// Шесть цифр — это 10^6 вариантов, поэтому лимит попыток строже, чем на пароль
// и на ключ входа. Общий бакет на эндпоинт дополняет per-IP: подменой
// X-Forwarded-For персональный лимит не обходится.
const ATTEMPT_LIMIT = 5;
const GLOBAL_ATTEMPT_LIMIT = 100;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const code = normalizeCode(String(body.code ?? ""));

  if (code.length !== 6) {
    return NextResponse.json(
      { ok: false, errors: [{ message: "Введите шестизначный код" }] },
      { status: 400 },
    );
  }

  const attemptKeys = [`code|${clientIp(req)}`, "code-global"];
  if (attemptKeys.some((k) => maxAttempts(k, k === "code-global" ? GLOBAL_ATTEMPT_LIMIT : ATTEMPT_LIMIT, ATTEMPT_WINDOW_MS))) {
    const wait = blockedMinutes(
      attemptKeys.map((k) => ({ key: k, limit: k === "code-global" ? GLOBAL_ATTEMPT_LIMIT : ATTEMPT_LIMIT })),
      ATTEMPT_WINDOW_MS,
    );
    return NextResponse.json(
      { ok: false, errors: [{ message: `Слишком много попыток. Подождите ${wait} мин.` }] },
      { status: 429 },
    );
  }

  const result = await loginWithCode(code);
  if (!result.ok) {
    attemptKeys.forEach((k) => noteFailure(k, ATTEMPT_WINDOW_MS));
    return NextResponse.json({ ok: false, errors: [{ message: result.reason }] }, { status: 401 });
  }
  attemptKeys.forEach((k) => resetAttempts(k));

  await issueCodeSession(result.user.id);

  await writeAudit(result.user, {
    action: "login",
    entity: "app_user",
    entityId: result.user.id,
    summary: "Вход по коду (пароль не задан)",
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
    via: "code",
  });

  return NextResponse.json({ ok: true, data: { needsPassword: true } });
}