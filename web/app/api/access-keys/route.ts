import { NextRequest, NextResponse } from "next/server";

import { issueAccessKey, listAccessKeys, revokeAccessKey } from "@/lib/access-keys";
import { sessionActor, writeAudit } from "@/lib/audit";
import { getSession } from "@/lib/session";

// Выдача, просмотр и отзыв ключей входа преподавателей (AGENTS.md п.13).
// Только администратор: таблица teacher_login_key доступна роли ADMIN в Hasura
// metadata, но проверка роли дублируется здесь, чтобы не отправлять лишний запрос.

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, errors: [{ message: "Не авторизован" }] }, { status: 401 });
  }
  if (session.role !== "ADMIN" && session.role !== "DEAN_ADMIN") {
    return NextResponse.json({ ok: false, errors: [{ message: "Недостаточно прав" }] }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const action: string = body.action ?? "";

  try {
    switch (action) {
      case "list": {
        return NextResponse.json({ data: { keys: await listAccessKeys() } });
      }
      case "issue": {
        const teacherId = Number(body.teacher_id);
        if (!Number.isInteger(teacherId) || teacherId <= 0) {
          return NextResponse.json(
            { ok: false, errors: [{ message: "Выберите преподавателя" }] },
            { status: 400 },
          );
        }
        const issued = await issueAccessKey(teacherId, session.id);
        await writeAudit(sessionActor(session), {
          action: "key_issue",
          entity: "teacher",
          entityId: teacherId,
          summary: "Выдан ключ входа преподавателю",
        });
        return NextResponse.json({ data: { issued } });
      }
      case "revoke": {
        await revokeAccessKey(Number(body.id));
        await writeAudit(sessionActor(session), {
          action: "key_revoke",
          entity: "teacher_login_key",
          entityId: Number(body.id),
          summary: "Ключ входа отозван",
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