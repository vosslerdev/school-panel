import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { clientIp } from "@/lib/attempt-limit";
import {
  PKCE_COOKIE,
  exchangeCode,
  findAppUserByEmail,
  parseSsoCookie,
} from "@/lib/sso";
import { writeAudit } from "@/lib/audit";
import { startSession } from "@/lib/session";

// Callback authorization code flow (P0 п.14): state и nonce сверяются с
// httpOnly-cookie, id_token проверяется по JWKS, вход выдаётся только
// существующей учётной записи app_user по email из Zitadel. Роль之举 у
// пользователя локальная — Zitadel не задаёт права доступа в системе.
// После проверки выпускаем собственную пару токенов (startSession).

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const error = url.searchParams.get("error");
  if (error) {
    return redirectLogin(req.nextUrl.origin, `Провайдер идентичности вернул ошибку: ${error}`);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) {
    return redirectLogin(req.nextUrl.origin, "Zitadel не передал код авторизации");
  }

  const jar = await cookies();
  const ctx = parseSsoCookie(jar.get(PKCE_COOKIE)?.value, state);
  if (!ctx) {
    return redirectLogin(req.nextUrl.origin, "Сессия входа устарела — начните заново");
  }
  jar.delete(PKCE_COOKIE);

  const result = await exchangeCode(code, ctx.verifier);
  if (!result.ok) {
    return redirectLogin(req.nextUrl.origin, `Не удалось войти через Zitadel: ${result.message}`);
  }
  if (result.claims.nonce !== ctx.nonce) {
    return redirectLogin(req.nextUrl.origin, "Сессия входа не совпадает с выдачей Zitadel");
  }

  const email: string = typeof result.claims.email === "string" ? result.claims.email : "";
  const user = email ? await findAppUserByEmail(email) : null;
  if (!user) {
    // JIT-создание пользователей сознательно не включено: вход только у тех,
    // кого добавил администратор (согласование — AGENTS.md п.14).
    return NextResponse.redirect(new URL("/forbidden", req.nextUrl.origin));
  }

  await startSession(user, { ua: req.headers.get("user-agent") ?? undefined, ip: clientIp(req) });
  await writeAudit({ id: user.id, email: user.email }, {
    action: "login",
    entity: "app_user",
    entityId: user.id,
    summary: "Вход через SSO (Zitadel)",
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
    via: "sso",
  });
  return NextResponse.redirect(new URL("/", req.nextUrl.origin));
}

/** Возвращаем на /login с текстом ошибки в query, не меняя state. */
function redirectLogin(origin: string, message: string): NextResponse {
  const url = new URL("/login", origin);
  url.searchParams.set("sso_error", message.slice(0, 200));
  return NextResponse.redirect(url.toString());
}
