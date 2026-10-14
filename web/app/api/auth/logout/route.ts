import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { REFRESH_COOKIE } from "@/lib/auth-constants";
import { endSession } from "@/lib/session";

/** Выход: отзывает refresh-токен на сервере и удаляет обе cookie. */
export async function POST() {
  await endSession((await cookies()).get(REFRESH_COOKIE)?.value);
  return NextResponse.json({ ok: true });
}
