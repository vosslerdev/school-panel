import "server-only";

import { gql, gqlAdmin, Runner } from "@/lib/graphql";

// Тикеты поддержки: преподаватель пишет их из раздела «Помощь», администратор
// отвечает и закрывает в разделе «Алерты». Запись идёт от роли пользователя:
// права TEACHER ограничены своими строками (user_id = X-Hasura-User-Id),
// администратор работает через admin secret — так он видит все тикеты.

const LIMITS = { subject: 200, body: 4000 };

export type { Ticket, TicketStatus } from "@/lib/tickets-shared";
export { TICKET_STATUS_LABEL } from "@/lib/tickets-shared";

import type { Ticket, TicketStatus } from "@/lib/tickets-shared";

interface TicketRow {
  id: number;
  subject: string;
  body: string;
  status: TicketStatus;
  admin_reply: string | null;
  created_at: string;
  updated_at: string;
  user: { email: string; teacher: { name: string } | null; student: { name: string } | null } | null;
}

function must<T>(res: { data?: T; errors?: { message: string }[] }): Promise<T> {
  if (res.errors || !res.data) {
    return Promise.reject(new Error(res.errors?.map((e) => e.message).join("; ") ?? "Ошибка запроса"));
  }
  return Promise.resolve(res.data);
}

function toTicket(row: TicketRow): Ticket {
  return {
    id: row.id,
    subject: row.subject,
    body: row.body,
    status: row.status,
    adminReply: row.admin_reply,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    authorName: row.user?.teacher?.name ?? row.user?.student?.name ?? "Преподаватель",
    authorEmail: row.user?.email ?? null,
  };
}

const FIELDS = `
  id subject body status admin_reply created_at updated_at
  user { email teacher { name } student { name } }`;

/** Свои тикеты — для преподавателя (страница «Помощь»). */
export async function getMyTickets(userId: number, run: Runner = gql): Promise<Ticket[]> {
  const data = await must<{ items: TicketRow[] }>(
    await run(
      `query MyTickets { items: support_ticket(order_by: { created_at: desc }, limit: 50) {${FIELDS}} }`,
    ),
  );
  return data.items.map(toTicket);
}

/** Все тикеты — администратору («Алерты»). Через admin secret: роль ADMIN
 *  видит все строки, но порядок и фильтр удобнее делать на сервере. */
export async function getAllTickets(status?: TicketStatus | "ALL"): Promise<Ticket[]> {
  const where = status && status !== "ALL" ? { status: { _eq: status } } : {};
  const data = await must<{ items: TicketRow[] }>(
    await gqlAdmin(
      `query AllTickets($where: support_ticket_bool_exp!) {
  items: support_ticket(where: $where, order_by: { created_at: desc }, limit: 200) {${FIELDS}}
}`,
      { where },
    ),
  );
  return data.items.map(toTicket);
}

/** Создание тикета — от роли преподавателя. user_id подставляет сервер из
 *  сессии: без него check-условие права insert (user_id = X-Hasura-User-Id)
 *  не выполняется, а из тела запроса его брать нельзя. */
export async function createTicket(
  userId: number,
  input: { subject: string; body: string },
  run: Runner = gql,
): Promise<Ticket> {
  const subject = input.subject.trim();
  const body = input.body.trim();
  if (!subject) throw new Error("Укажите тему");
  if (!body) throw new Error("Опишите вопрос");
  if (subject.length > LIMITS.subject) throw new Error(`Тема: не больше ${LIMITS.subject} символов`);
  if (body.length > LIMITS.body) throw new Error(`Описание: не больше ${LIMITS.body} символов`);

  const data = await must<{ insert_support_ticket: { returning: TicketRow[] } }>(
    await run(
      `mutation NewTicket($objects: [support_ticket_insert_input!]!) {
  insert_support_ticket(objects: $objects) { returning {${FIELDS}} }
}`,
      { objects: [{ user_id: userId, subject, body }] },
    ),
  );
  const row = data.insert_support_ticket.returning[0];
  if (!row) throw new Error("Тикет не создан");
  return toTicket(row);
}

/** Ответ администратора и/или смена статуса. */
export async function answerTicket(
  id: number,
  adminId: number,
  options: { reply?: string | null; status?: TicketStatus },
): Promise<void> {
  const set: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (options.reply !== undefined && options.reply !== null) {
    const reply = options.reply.trim();
    if (reply.length > LIMITS.body) throw new Error(`Ответ: не больше ${LIMITS.body} символов`);
    set.admin_reply = reply;
    set.admin_id = adminId;
  }
  if (options.status) {
    set.status = options.status;
    set.resolved_at = options.status === "resolved" ? new Date().toISOString() : null;
    set.admin_id = adminId;
  }
  const res = await gqlAdmin<{ update_support_ticket: { returning: { id: number }[] } }>(
    `mutation Answer($id: Int!, $set: support_ticket_set_input!) {
  update_support_ticket(where: { id: { _eq: $id } }, _set: $set) { returning { id } }
}`,
    { id, set },
  );
  if (res.errors) throw new Error(res.errors.map((e) => e.message).join("; "));
  if (!res.data?.update_support_ticket.returning.length) throw new Error("Тикет не найден");
}