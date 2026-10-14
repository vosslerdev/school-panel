import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { REFRESH_COOKIE } from "@/lib/auth-constants";
import { rotateSession } from "@/lib/session";

/**
 * Обновляет пару токенов по refresh-токену из httpOnly cookie.
 * Access-токен живёт 15 минут, refresh-токен ротируется при каждом вызове,
 * поэтому истёкший access-токен продлевает сессию без повторного входа.
 */
export async function POST() {
  const token = (await cookies()).get(REFRESH_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ ok: false, errors: [{ message: "Нет refresh-токена" }] }, { status: 401 });
  }

  const user = await rotateSession(token);
  if (!user) {
    return NextResponse.json({ ok: false, errors: [{ message: "Сессия истекла" }] }, { status: 401 });
  }

  return NextResponse.json({ ok: true, data: { user } });
}
