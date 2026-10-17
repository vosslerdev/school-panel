import { NextRequest, NextResponse } from "next/server";

import { sessionActor, writeAudit } from "@/lib/audit";
import { getSession } from "@/lib/session";
import { issueLoginCode, listLoginCodes, revokeLoginCode } from "@/lib/login-codes";

// Коды первого входа преподавателей: выдача, список и отзыв. Так же, как ключи
// входа, только администратор: таблица login_code доступна роли ADMIN в Hasura
// metadata, проверка роли дублируется здесь, чтобы не слать лишний запрос.

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, errors: [{ message: "Не авторизован" }] }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ ok: false, errors: [{ message: "Недостаточно прав" }] }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const action: string = body.action ?? "";

  try {
    switch (action) {
      case "list":
        return NextResponse.json({ data: { codes: await listLoginCodes() } });
      case "issue": {
        const teacherId = Number(body.teacher_id);
        if (!Number.isInteger(teacherId) || teacherId <= 0) {
          return NextResponse.json(
            { ok: false, errors: [{ message: "Выберите преподавателя" }] },
            { status: 400 },
          );
        }
        const issued = await issueLoginCode(teacherId, session.id);
        await writeAudit(sessionActor(session), {
          action: "code_issue",
          entity: "teacher",
          entityId: teacherId,
          summary: "Выдан код первого входа преподавателю",
        });
        return NextResponse.json({ data: { issued } });
      }
      case "revoke": {
        await revokeLoginCode(Number(body.id));
        await writeAudit(sessionActor(session), {
          action: "code_revoke",
          entity: "login_code",
          entityId: Number(body.id),
          summary: "Код первого входа отозван",
        });
        return NextResponse.json({ data: { ok: true } });
      }
      default:
        return NextResponse.json({ ok: false, errors: [{ message: "Неизвестное действие" }] });
    }
  } catch (e) {
    return NextResponse.json({
      ok: false,
      errors: [{ message: e instanceof Error ? e.message : String(e) }],
    });
  }
}