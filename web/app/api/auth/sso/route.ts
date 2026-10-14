import { NextRequest, NextResponse } from "next/server";

import { PKCE_COOKIE, PKCE_COOKIE_TTL_SEC, createSsoStart, ssoConfigured } from "@/lib/sso";

// Старт входа через Zitadel (P0 п.14): bearer браузеру не выдаётся, ответственность
// за учётные данные лежит на Zitadel; BFF лишь проверяет id_token и затем
// выпускает свою сессию (/api/auth/login-подобный слой). Флоу — authorization
// code + PKCE(S256): клиент получатель кода — конфиденциальный (client_secret_post).

export async function GET(_req: NextRequest) {
  if (!ssoConfigured()) {
    return NextResponse.json(
      {
        errors: [
          {
            message:
              "SSO не настроен: задайте ZITADEL_BASE_URL, ZITADEL_CLIENT_ID и ZITADEL_CLIENT_SECRET (см. web/.env.example)",
          },
        ],
      },
      { status: 503 },
    );
  }

  const start = await createSsoStart();
  if (!start) {
    return NextResponse.json(
      { errors: [{ message: "Zitadel недоступен или пишет некорректные метаданные OIDC" }] },
      { status: 502 },
    );
  }

  // state/nonce/verifier живут в httpOnly-cookie вместо БД-сессий-болванок:
  // флоу короткий (10 минут), поэтому подмена state не может пережить страницу.
  const response = NextResponse.redirect(start.url);
  response.cookies.set(PKCE_COOKIE, JSON.stringify(start.ctx), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: PKCE_COOKIE_TTL_SEC,
  });
  return response;
}