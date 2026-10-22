import { NextResponse } from "next/server";

import { gqlAdmin } from "@/lib/graphql";
import { getSession } from "@/lib/session";

/** Текущий пользователь для клиентских компонентов (имя, email, роль)
 *  и флаг временного пароля — по нему панель показывает обязательное
 *  окно смены пароля (компонент PasswordChangeGuard). */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, data: null }, { status: 401 });
  }
  const res = await gqlAdmin<{ app_user: { password_temporary: boolean }[] }>(
    `query T($id: Int!) {
  app_user(where: { id: { _eq: $id } }, limit: 1) { password_temporary }
}`,
    { id: session.id },
  );
  const passwordTemporary = res.data?.app_user[0]?.password_temporary ?? false;
  return NextResponse.json({
    ok: true,
    data: { user: { id: session.id, email: session.email, role: session.role, name: session.name }, passwordTemporary },
  });
}
