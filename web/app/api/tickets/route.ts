import { NextRequest, NextResponse } from "next/server";

import { getSession } from "@/lib/session";
import { addTicketMessage, getMyTickets, createTicket, type Ticket } from "@/lib/tickets";
import { gql } from "@/lib/graphql";

// Тикеты поддержки из раздела «Помощь»: список своих и создание нового.
// user_id и доступные строки ограничиваются сессией и правами роли.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ errors: [{ message: "Не авторизован" }] }, { status: 401 });
  }
  if (session.role !== "TEACHER" && session.role !== "ADMIN" && session.role !== "DEAN_ADMIN") {
    return NextResponse.json({ errors: [{ message: "Недостаточно прав" }] }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const action: string = body.action ?? "";

  try {
    if (action === "list") {
      const items: Ticket[] = await getMyTickets(session.id, gql);
      return NextResponse.json({ data: { items } });
    }
    if (action === "create") {
      const ticket = await createTicket(
        session.id,
        { subject: String(body.subject ?? ""), body: String(body.body ?? "") },
        gql,
        session.role,
      );
      return NextResponse.json({ data: { ticket } });
    }
    if (action === "reply") {
      await addTicketMessage(Number(body.id), session.id, String(body.body ?? ""), {
        requireActive: true,
        actorRole: session.role,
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