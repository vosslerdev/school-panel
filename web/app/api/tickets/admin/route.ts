import { NextRequest, NextResponse } from "next/server";

import { getSession } from "@/lib/session";
import { answerTicket, getAllTickets, type TicketStatus } from "@/lib/tickets";

// «Алерты» администратора: все тикеты поддержки — список, ответ, статусы.
// Запросы идут от admin secret: роль ADMIN и так видит все строки.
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
      return NextResponse.json({ data: { items: await getAllTickets(status) } });
    }
    if (action === "answer") {
      await answerTicket(Number(body.id), session.id, {
        reply: body.reply === undefined ? undefined : String(body.reply ?? ""),
        status: body.status && body.status !== "ALL" ? (body.status as TicketStatus) : undefined,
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