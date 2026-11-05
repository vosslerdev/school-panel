import { NextResponse } from "next/server";

import { sessionActor, writeAudit } from "@/lib/audit";
import { createAdmin } from "@/lib/users";
import { getSession } from "@/lib/session";
import { prepareEmail, validatePassword } from "@/lib/validation";

/**
 * Создание учётной записи администратора: глобальной (решение владельца:
 * до пяти) или, с `deaneryId`, администратора деканата (ADR-001, роль
 * DEAN_ADMIN — видит только свой деканат, лимит на них не действует).
 * Пароль задаёт тот, кто создаёт, — новый администратор входит им по почте
 * на /login. Потом пароль админа деканата сбрасывает глобальный
 * администратор на «Профиле» (/api/users/password); пароль глобального
 * администратора меняет только `scripts/create_user.py --reset`.
 */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ errors: [{ message: "Не авторизован" }] }, { status: 401 });
  }
  if (session.role !== "ADMIN" && session.role !== "DEAN_ADMIN") {
    return NextResponse.json({ errors: [{ message: "Недостаточно прав" }] }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
    deaneryId?: number | string | null;
  };
  const prepared = prepareEmail(String(body.email ?? ""));
  if ("error" in prepared) {
    return NextResponse.json({ errors: [{ message: prepared.error }] }, { status: 400 });
  }
  const password = String(body.password ?? "");
  const passwordProblem = validatePassword(password, true);
  if (passwordProblem) {
    return NextResponse.json({ errors: [{ message: passwordProblem }] }, { status: 400 });
  }

  // Для DEAN_ADMIN деканат определяет только серверная сессия: тело запроса
  // не может превратить новую учётку в глобального ADMIN или отнести её к
  // чужому деканату. Для ADMIN деканат в теле означает DEAN_ADMIN, его
  // отсутствие — глобальную учётку.
  let deaneryId: number | undefined;
  if (session.role === "DEAN_ADMIN") {
    deaneryId = session.deaneryId;
    if (!deaneryId) {
      return NextResponse.json({ errors: [{ message: "В сессии не указан деканат" }] }, { status: 403 });
    }
  } else if (body.deaneryId !== undefined && body.deaneryId !== null && body.deaneryId !== "") {
    const id = Number(body.deaneryId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ errors: [{ message: "Некорректный деканат" }] }, { status: 400 });
    }
    deaneryId = id;
  }

  const result = await createAdmin(prepared.email, password, deaneryId === undefined ? {} : { deaneryId });
  if (!result.ok) {
    return NextResponse.json({ errors: [{ message: result.message }] }, { status: 400 });
  }

  await writeAudit(sessionActor(session), {
    action: "create",
    entity: "app_user",
    entityId: result.id,
    summary: `Создание: ${deaneryId ? "администратор деканата" : "администратор"} ${result.email}`,
    meta: { email: result.email, ...(deaneryId ? { deaneryId } : {}) },
  });
  return NextResponse.json({ ok: true, data: { id: result.id, email: result.email } });
}
