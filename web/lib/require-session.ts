import { redirect } from "next/navigation";

import { Role } from "@/lib/jwt";
import { getSession, Session } from "@/lib/session";

/**
 * Доступ к закрытой странице. Истёкший access-токен при живом refresh-токене
 * не считается отказом: сессию продлевает SessionRenewer в layout панели.
 */
export async function requireSession(): Promise<Session | null> {
  return getSession();
}

/** Страницы, доступные только определённым ролям. */
export async function requireRole(roles: Role[]): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!roles.includes(session.role)) redirect("/forbidden");
  return session;
}
