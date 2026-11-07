import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";

import {
  ACCESS_COOKIE,
  COOKIE_OPTIONS,
  REFRESH_COOKIE,
  REFRESH_TOKEN_TTL_SEC,
} from "@/lib/auth-constants";
import { getDemoSession, isDemoMode } from "@/lib/demo";
import { gqlAdmin, GqlResult } from "@/lib/graphql";
import { AccessTokenClaims, ACCESS_TOKEN_TTL_SEC, issueAccessToken, Role, verifyAccessToken } from "@/lib/jwt";

// Refresh-токен — непрозрачная случайная строка (32 байта), в БД лежит
// только sha256-хеш. Это делает возможным отзыв сессии на сервере.
// Access-токен — JWT (web/lib/jwt.ts), проверяется Constellation.

export interface AuthUser {
  id: number;
  email: string;
  role: Role;
  name: string | null;
  /** Деканат роли DEAN_ADMIN (ADR-001); у остальных ролей отсутствует. */
  deaneryId?: number;
  /** аватар профиля: у преподавателя из `teacher`, у остальных из `app_user`.
   * Необязателен — часть мест входа собирает AuthUser без запроса аватара. */
  avatar?: string | null;
}

export interface Session extends AuthUser {
  claims: AccessTokenClaims;
}

interface SessionRow {
  id: number;
  user_id: number;
  revoked_at: string | null;
  expires_at: string;
}

// ---------- хранилище сессий (admin secret: пользовательского JWT ещё нет) ----------

const SESSION_FIELDS = "id user_id revoked_at expires_at";

const SELECT_BY_TOKEN = `
query ByToken($hash: String!) {
  auth_session(where: { token_hash: { _eq: $hash } }, limit: 1) { ${SESSION_FIELDS} }
}`;

const INSERT_SESSION = `
mutation NewSession($userId: Int!, $hash: String!, $expiresAt: timestamptz!, $ua: String, $ip: String) {
  insert_auth_session(objects: [{ user_id: $userId, token_hash: $hash, expires_at: $expiresAt, user_agent: $ua, ip: $ip }]) {
    returning { id }
  }
}`;

const REVOKE_SESSION = `
mutation Revoke($hash: String!) {
  update_auth_session(where: { token_hash: { _eq: $hash } }, _set: { revoked_at: "now()" }) {
    returning { id }
  }
}`;

const REVOKE_ALL = `
mutation RevokeAll($userId: Int!) {
  update_auth_session(where: { user_id: { _eq: $userId }, revoked_at: { _is_null: true } }, _set: { revoked_at: "now()" }) {
    returning { id }
  }
}`;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Ошибки служебных запросов не глотаем: потерянная сессия выглядит как «вышел» */
function assertOk(res: GqlResult<unknown>, what: string): void {
  if (res.errors) {
    throw new Error(`${what}: ${res.errors.map((e) => e.message).join("; ")}`);
  }
}

async function findSession(token: string): Promise<SessionRow | null> {
  const res = await gqlAdmin<{ auth_session: SessionRow[] }>(SELECT_BY_TOKEN, { hash: hashToken(token) });
  assertOk(res, "поиск сессии");
  return res.data?.auth_session[0] ?? null;
}

// ---------- операции сессии ----------

export async function startSession(user: AuthUser, meta: { ua?: string; ip?: string }): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SEC * 1000).toISOString();

  const created = await gqlAdmin(INSERT_SESSION, {
    userId: user.id,
    hash: hashToken(token),
    expiresAt,
    ua: meta.ua?.slice(0, 300) ?? null,
    ip: meta.ip ?? null,
  });
  assertOk(created, "создание сессии");

  await writeCookies(issueAccessToken(user.id, user.role, user.deaneryId), token);
}

/** Ротация refresh-токена: старый отзывается, выдаётся новая пара токенов. */
export async function rotateSession(token: string): Promise<AuthUser | null> {
  const row = await findSession(token);
  if (!row || row.revoked_at || new Date(row.expires_at).getTime() <= Date.now()) {
    return null;
  }

  assertOk(await gqlAdmin(REVOKE_SESSION, { hash: hashToken(token) }), "отзыв сессии");

  const user = await loadUser(row.user_id);
  if (!user) return null;

  await startSession(user, {});
  return user;
}

export async function endSession(token: string | undefined): Promise<void> {
  if (token) {
    assertOk(await gqlAdmin(REVOKE_SESSION, { hash: hashToken(token) }), "выход");
  }
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

/** Завершает все сессии пользователя — например, после смены пароля. */
export async function revokeAllSessions(userId: number): Promise<void> {
  assertOk(await gqlAdmin(REVOKE_ALL, { userId }), "отзыв сессий пользователя");
}

// ---------- чтение текущей сессии ----------

/**
 * Возвращает пользователя по access-токену из cookie.
 * Истёкший access-токен — не ошибка 401, а повод обновить его по refresh-токену.
 */
// cache() убирает повторный запрос в БД: layout и страница одного рендера
// зовут getSession() одновременно, а данные сессии в рамках запроса не меняются.
export const getSession = cache(async (): Promise<Session | null> => {
  if (isDemoMode()) return getDemoSession();
  const jar = await cookies();
  const access = jar.get(ACCESS_COOKIE)?.value;
  if (!access) return null;

  const claims = verifyAccessToken(access);
  if (!claims) return null;

  const user = await loadUser(Number(claims.sub));
  if (!user) return null;

  return { ...user, claims };
});

async function loadUser(userId: number): Promise<AuthUser | null> {
  const res = await gqlAdmin<{
    app_user: {
      id: number;
      email: string;
      role: string;
      avatar: string | null;
      name: string | null;
      deanery_id: number | null;
      teacher: { name: string; avatar: string | null } | null;
    }[];
  }>(
    `query User($id: Int!) {
      app_user(where: { id: { _eq: $id } }, limit: 1) {
        id email role avatar name deanery_id
        teacher { name avatar }
      }
    }`,
    { id: userId },
  );

  const row = res.data?.app_user[0];
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    role: row.role as Role,
    // ФИО преподавателя живёт в teacher, администратора — в app_user.name
    name: row.teacher?.name ?? row.name,
    avatar: row.teacher?.avatar ?? row.avatar ?? null,
    deaneryId: row.deanery_id ?? undefined,
  };
}

async function writeCookies(accessToken: string, refreshToken: string): Promise<void> {
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, accessToken, { ...COOKIE_OPTIONS, maxAge: ACCESS_TOKEN_TTL_SEC });
  jar.set(REFRESH_COOKIE, refreshToken, { ...COOKIE_OPTIONS, maxAge: REFRESH_TOKEN_TTL_SEC });
}
