import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

import { COOKIE_OPTIONS } from "@/lib/auth-constants";

// Короткая сессия «код принят, поставь пароль»: после входа по одноразовому
// коду полноценную сессию выдавать нельзя — пароль ещё не задан. Cookie
// подписана тем же JWT_SECRET, что и access-токены, и живёт 15 минут.

const COOKIE = "nm_code_auth";
const TTL_SEC = 15 * 60;

function secret(): string {
  const value = process.env.JWT_SECRET;
  if (!value) {
    throw new Error("JWT_SECRET не задан (см. .env.example в корне репозитория)");
  }
  return value;
}

function sign(data: string): string {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

/** Вызывается только в маршрутах (Server Actions/Route Handlers), не в рендере. */
export async function issueCodeSession(userId: number): Promise<void> {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Math.floor(Date.now() / 1000) + TTL_SEC }),
  ).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, { ...COOKIE_OPTIONS, maxAge: TTL_SEC });
}

/** id пользователя, которому вход по коду ещё не завершён, иначе null. */
export async function readCodeSession(): Promise<number | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;

  const payload = raw.slice(0, dot);
  const expected = sign(payload);
  const given = raw.slice(dot + 1);
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: number;
      exp?: number;
    };
    if (typeof data.uid !== "number" || typeof data.exp !== "number") return null;
    if (data.exp * 1000 <= Date.now()) return null;
    return data.uid;
  } catch {
    return null;
  }
}

export async function clearCodeSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}