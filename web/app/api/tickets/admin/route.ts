import { NextRequest, NextResponse } from "next/server";

import { sessionActor, writeAudit } from "@/lib/audit";
import { getSession } from "@/lib/session";
import {
  answerTicket,
  deleteTicket,
  escalateTicket,
  getActiveTicketCount,
  getAllTickets,
  type TicketStatus,
} from "@/lib/tickets";

// «Алерты» администратора: тикеты, переписка, статусы и счётчик активных.
// Запросы идут от роли пользователя: ADMIN видит все строки, DEAN_ADMIN — свой деканат.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ errors: [{ message: "Не авторизован" }] }, { status: 401 });
  }
  if (session.role !== "ADMIN" && session.role !== "DEAN_ADMIN") {
    return NextResponse.json({ errors: [{ message: "Недостаточно прав" }] }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const action: string = body.action ?? "";
  const status = ["new", "in_progress", "resolved"].includes(body.status)
    ? (body.status as TicketStatus)
    : "ALL";

  try {
    if (action === "list") {
      return NextResponse.json({ data: { items: await getAllTickets(status, session.id, session.role) } });
    }
    if (action === "active_count") {
      return NextResponse.json({ data: { count: await getActiveTicketCount(session.role) } });
    }
    if (action === "answer") {
      await answerTicket(Number(body.id), session.id, {
        reply: body.reply === undefined ? undefined : String(body.reply ?? ""),
        status: body.status && body.status !== "ALL" ? (body.status as TicketStatus) : undefined,
        actorRole: session.role,
      });
      return NextResponse.json({ data: { ok: true } });
    }
    if (action === "escalate") {
      if (session.role !== "DEAN_ADMIN") {
        return NextResponse.json({ errors: [{ message: "Передавать обращение может администратор деканата" }] }, { status: 403 });
      }
      const id = Number(body.id);
      const subject = await escalateTicket(id, session.id);
      await writeAudit(sessionActor(session), {
        action: "escalate",
        entity: "support_ticket",
        entityId: id,
        summary: `Обращение «${subject}» передано главному администратору`,
      });
      return NextResponse.json({ data: { ok: true } });
    }
    if (action === "delete") {
      // Право delete в Hasura есть только у глобального ADMIN: администратор
      // деканата работает со своими обращениями, но не удаляет их
      if (session.role !== "ADMIN") {
        return NextResponse.json({ errors: [{ message: "Удалять обращения может только глобальный администратор" }] }, { status: 403 });
      }
      const id = Number(body.id);
      const subject = await deleteTicket(id, session.id);
      await writeAudit(sessionActor(session), {
        action: "delete",
        entity: "support_ticket",
        entityId: id,
        summary: `Удалено завершённое обращение «${subject}»`,
      });
      return NextResponse.json({ data: { ok: true } });
    }
    return NextResponse.json({ errors: [{ message: "Неизвестное действие" }] });
  } catch (e) {
    return NextResponse.json({
      errors: [{ message: e instanceof Error ? e.message : String(e) }],
    });
  }
}