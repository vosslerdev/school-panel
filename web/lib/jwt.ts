import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

// Access-токен — HS256 JWT, который проверяет Constellation (P0 п.10).
// Ключ общий с настройкой Constellation/Hasura (JWT_SECRET в .env).
// Своя реализация на node:crypto вместо jsonwebtoken: проверка подписи —
// три строки, лишняя зависимость в проекте не нужна.

export type Role = "ADMIN" | "TEACHER" | "DEAN_ADMIN";

export const ACCESS_TOKEN_TTL_SEC = 15 * 60;

const HASURA_CLAIMS = "https://hasura.io/jwt/claims";

export interface AccessTokenClaims {
  sub: string;
  role: Role;
  iat: number;
  exp: number;
  /** Деканат роли DEAN_ADMIN; у ADMIN и TEACHER отсутствует. */
  deaneryId?: number;
}

function secret(): string {
  const value = process.env.JWT_SECRET;
  if (!value) {
    throw new Error("JWT_SECRET не задан (см. .env.example в корне репозитория)");
  }
  return value;
}

function b64url(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function sign(data: string): string {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

/**
 * Выпускает access-токен с hasura-claims для роли пользователя.
 * @param deaneryId обязателен для роли DEAN_ADMIN (иначе выпущенный токен не пройдёт проверку).
 */
export function issueAccessToken(userId: number, role: Role, deaneryId?: number): string {
  const now = Math.floor(Date.now() / 1000);
  const hasura: Record<string, string | string[]> = {
    "x-hasura-default-role": role,
    "x-hasura-allowed-roles": [role],
    "x-hasura-user-id": String(userId),
  };
  if (deaneryId !== undefined) {
    hasura["x-hasura-deanery-id"] = String(deaneryId);
  }
  const payload = {
    sub: String(userId),
    iat: now,
    exp: now + ACCESS_TOKEN_TTL_SEC,
    typ: "access",
    [HASURA_CLAIMS]: hasura,
  };
  const signingInput = `${b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64url(
    JSON.stringify(payload),
  )}`;
  return `${signingInput}.${sign(signingInput)}`;
}

/**
 * Проверяет подпись и срок access-токена.
 * Возвращает claims или null; ошибки не логируются и не различаются.
 * DEAN_ADMIN обязан иметь положительный deaneryId, прочие роли — не иметь.
 */
export function verifyAccessToken(token: string): AccessTokenClaims | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;

  const expected = Buffer.from(sign(`${header}.${payload}`), "base64url");
  const actual = Buffer.from(signature, "base64url");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  let claims: Record<string, unknown>;
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== "number" || claims.exp <= now) return null;
  if (claims.typ !== "access") return null;

  const hasura = claims[HASURA_CLAIMS] as Record<string, unknown> | undefined;
  const role = hasura?.["x-hasura-default-role"];
  if (
    typeof claims.sub !== "string" ||
    (role !== "ADMIN" && role !== "TEACHER" && role !== "DEAN_ADMIN")
  ) {
    return null;
  }

  const deaneryRaw = hasura?.["x-hasura-deanery-id"];
  const deaneryNum =
    typeof deaneryRaw === "string" && deaneryRaw !== "" ? Number(deaneryRaw) : undefined;
  const deaneryId =
    deaneryNum !== undefined &&
    Number.isSafeInteger(deaneryNum) &&
    deaneryNum > 0 &&
    String(deaneryNum) === deaneryRaw
      ? deaneryNum
      : undefined;
  // DEAN_ADMIN без деканата и чужая роль с деканатом — повреждённый токен
  if ((role === "DEAN_ADMIN") !== (deaneryId !== undefined)) return null;

  return { sub: claims.sub, role, iat: Number(claims.iat) || now, exp: claims.exp, deaneryId };
}
