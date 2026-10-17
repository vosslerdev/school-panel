import { NextResponse } from "next/server";

import { sessionActor, writeAudit } from "@/lib/audit";
import { createAdmin } from "@/lib/users";
import { getSession } from "@/lib/session";
import { prepareEmail, validatePassword } from "@/lib/validation";

/**
 * Создание ещё одной учётной записи администратора (решение владельца:
 * до пяти администраторов). Пароль задаёт тот, кто создаёт, — новый
 * администратор входит им по почте на /login. Сброс пароля учётной записи
 * ADMIN в веб-клиенте закрыт, его делает `scripts/create_user.py --reset`.
 */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ errors: [{ message: "Не авторизован" }] }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ errors: [{ message: "Недостаточно прав" }] }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  const prepared = prepareEmail(String(body.email ?? ""));
  if ("error" in prepared) {
    return NextResponse.json({ errors: [{ message: prepared.error }] }, { status: 400 });
  }
  const password = String(body.password ?? "");
  const passwordProblem = validatePassword(password, true);
  if (passwordProblem) {
    return NextResponse.json({ errors: [{ message: passwordProblem }] }, { status: 400 });
  }

  const result = await createAdmin(prepared.email, password);
  if (!result.ok) {
    return NextResponse.json({ errors: [{ message: result.message }] }, { status: 400 });
  }

  await writeAudit(sessionActor(session), {
    action: "create",
    entity: "app_user",
    entityId: result.id,
    summary: `Создание: администратор ${result.email}`,
    meta: { email: result.email },
  });
  return NextResponse.json({ ok: true, data: { id: result.id, email: result.email } });
}
