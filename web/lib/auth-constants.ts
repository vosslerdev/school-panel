import "server-only";

// Общие константы авторизации: используются и GraphQL-клиентом, и сессиями.
// Вынесены отдельно, чтобы не было циклических импортов session -> graphql.

export const ACCESS_COOKIE = "nm_at";
export const REFRESH_COOKIE = "nm_rt";

export const REFRESH_TOKEN_TTL_SEC = 30 * 24 * 60 * 60;

export const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  secure: process.env.NODE_ENV === "production",
} as const;
