import "server-only";

import { cookies } from "next/headers";
import { GraphQLClient } from "graphql-request";

import { ACCESS_COOKIE } from "@/lib/auth-constants";
import { isDemoMode } from "@/lib/demo";
import { demoGraphql } from "@/lib/demo-data";
import { noteGraphqlError } from "@/lib/system-metrics";

// Клиентский трафик идёт только в Constellation (P0 п.4).
// Заголовок x-hasura-role не задаётся: роль приходит из access-токена
// (x-hasura-default-role), иначе запросы шли бы с правами посторонней роли.
const client = new GraphQLClient(
  process.env.GRAPHQL_ENDPOINT ?? "http://localhost:8000/v1/graphql",
);

function adminSecret(): string {
  const secret = process.env.GRAPHQL_ADMIN_SECRET;
  if (!secret) {
    throw new Error("GRAPHQL_ADMIN_SECRET не задан (см. web/.env.example)");
  }
  return secret;
}

export interface GqlError {
  message: string;
}

export interface GqlResult<T> {
  data?: T;
  errors?: GqlError[];
}

/** Способ выполнить запрос к Constellation: от роли пользователя или от сервера. */
export type Runner = <T>(
  query: string,
  variables?: Record<string, unknown>,
) => Promise<GqlResult<T>>;

async function request<T>(
  query: string,
  variables: Record<string, unknown> | undefined,
  headers: Record<string, string>,
): Promise<GqlResult<T>> {
  if (isDemoMode()) return demoGraphql<T>(query, variables);
  try {
    const data = await client.request<T>(query, variables, headers);
    return { data };
  } catch (e) {
    noteGraphqlError();
    return { errors: [{ message: e instanceof Error ? e.message : String(e) }] };
  }
}

/**
 * Запрос от имени пользователя: Bearer-токен с его ролью,
 * доступ ограничивают permissions соответствующей роли.
 */
export async function gql<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<GqlResult<T>> {
  if (isDemoMode()) return demoGraphql<T>(query, variables);
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) {
    return { errors: [{ message: "Не авторизован" }] };
  }
  return request<T>(query, variables, { Authorization: `Bearer ${token}` });
}

/**
 * Служебный запрос от имени сервера (admin secret, обходит permissions).
 * Используется только для auth_session и входа: там пользовательского JWT нет.
 */
export async function gqlAdmin<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<GqlResult<T>> {
  if (isDemoMode()) return demoGraphql<T>(query, variables);
  return request<T>(query, variables, { "x-hasura-admin-secret": adminSecret() });
}
