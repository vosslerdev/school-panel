import "server-only";

import { gql, Runner } from "@/lib/graphql";
import type { Role } from "@/lib/jwt";
import { broadcastTicketUpdate, publishTicketUpdate, ticketScope } from "@/lib/ticket-realtime";

const LIMITS = { subject: 200, body: 4000 };

export type { Ticket, TicketStatus } from "@/lib/tickets-shared";
export { TICKET_STATUS_LABEL } from "@/lib/tickets-shared";

import type { Ticket, TicketMessage, TicketStatus } from "@/lib/tickets-shared";

interface TicketMessageRow {
  id: number;
  body: string;
  user_id: number | null;
  created_at: string;
  user: {
    email: string;
    name: string | null;
    teacher: { name: string } | null;
  } | null;
}

interface TicketRow {
  id: number;
  subject: string;
  body: string;
  status: TicketStatus;
  admin_reply: string | null;
  admin_id: number | null;
  created_at: string;
  updated_at: string;
  claimed_at: string | null;
  user: { email: string; teacher: { name: string } | null } | null;
  claimer: { email: string; name: string | null; teacher: { name: string } | null } | null;
  messages: TicketMessageRow[];
}

function must<T>(res: { data?: T; errors?: { message: string }[] }): Promise<T> {
  if (res.errors || !res.data) {
    return Promise.reject(new Error(res.errors?.map((e) => e.message).join("; ") ?? "Ошибка запроса"));
  }
  return Promise.resolve(res.data);
}

function toMessage(row: TicketMessageRow, viewerId: number): TicketMessage {
  return {
    id: row.id,
    body: row.body,
    authorName: row.user?.teacher?.name ?? row.user?.name ?? row.user?.email ?? "Администратор",
    isOwn: row.user_id === viewerId,
    createdAt: row.created_at,
  };
}

function toTicket(row: TicketRow, viewerId: number): Ticket {
  const messages = row.messages.map((message) => toMessage(message, viewerId));
  if (row.admin_reply && messages.length === 0) {
    messages.push({
      id: -row.id,
      body: row.admin_reply,
      authorName: "Администратор",
      isOwn: row.admin_id === viewerId,
      createdAt: row.updated_at,
    });
  }
  return {
    id: row.id,
    subject: row.subject,
    body: row.body,
    status: row.status,
    adminReply: row.admin_reply,
    messages,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    authorName: row.user?.teacher?.name ?? "Преподаватель",
    authorEmail: row.user?.email ?? null,
    claimedBy: row.claimer ? row.claimer.teacher?.name ?? row.claimer.name ?? row.claimer.email : null,
    claimedAt: row.claimed_at,
  };
}

const FIELDS = `
  id subject body status admin_reply admin_id created_at updated_at claimed_at
  user { email teacher { name } }
  claimer { email name teacher { name } }
  messages(order_by: { created_at: asc, id: asc }) {
    id body user_id created_at
    user { email name teacher { name } }
  }`;

export async function getMyTickets(userId: number, run: Runner = gql): Promise<Ticket[]> {
  const data = await must<{ items: TicketRow[] }>(
    await run(
      `query MyTickets($userId: Int!) {
  items: support_ticket(where: { user_id: { _eq: $userId } }, order_by: { created_at: desc }, limit: 50) {${FIELDS}}
}`,
      { userId },
    ),
  );
  return data.items.map((row) => toTicket(row, userId));
}

export async function getAllTickets(status: TicketStatus | "ALL" | undefined, viewerId: number): Promise<Ticket[]> {
  const where = status && status !== "ALL" ? { status: { _eq: status } } : {};
  const data = await must<{ items: TicketRow[] }>(
    await gql(
      `query AllTickets($where: support_ticket_bool_exp!) {
  items: support_ticket(where: $where, order_by: { created_at: desc }, limit: 200) {${FIELDS}}
}`,
      { where },
    ),
  );
  return data.items.map((row) => toTicket(row, viewerId));
}

export async function getActiveTicketCount(): Promise<number> {
  const data = await must<{ tickets: { aggregate: { count: number } } }>(
    await gql(`query ActiveTickets {
  tickets: support_ticket_aggregate(where: { status: { _in: ["new", "in_progress"] } }) {
    aggregate { count }
  }
}`),
  );
  return data.tickets.aggregate.count;
}

export async function createTicket(
  userId: number,
  input: { subject: string; body: string },
  run: Runner = gql,
  actorRole?: Role,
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
  await publishTicketUpdate(row.id, actorRole ? { id: userId, role: actorRole } : undefined);
  return toTicket(row, userId);
}

export async function addTicketMessage(
  ticketId: number,
  userId: number,
  input: string,
  options: { requireActive?: boolean; actorRole?: Role } = {},
): Promise<void> {
  const body = input.trim();
  if (!body) throw new Error("Введите сообщение");
  if (body.length > LIMITS.body) throw new Error(`Сообщение: не больше ${LIMITS.body} символов`);

  if (options.requireActive) {
    const data = await must<{ ticket: { status: TicketStatus } | null }>(
      await gql(`query TicketForReply($id: Int!) {
  ticket: support_ticket_by_pk(id: $id) { status }
}`, { id: ticketId }),
    );
    if (!data.ticket) throw new Error("Обращение не найдено");
    if (data.ticket.status === "resolved") throw new Error("Обращение закрыто. Создайте новый тикет");
  }

  const data = await must<{ insert_support_ticket_message: { returning: { id: number }[] } }>(
    await gql(
      `mutation NewTicketMessage($objects: [support_ticket_message_insert_input!]!) {
  insert_support_ticket_message(objects: $objects) { returning { id } }
}`,
      { objects: [{ ticket_id: ticketId, user_id: userId, body }] },
    ),
  );
  if (!data.insert_support_ticket_message.returning.length) throw new Error("Сообщение не отправлено");
  await publishTicketUpdate(ticketId, { id: userId, role: options.actorRole ?? "TEACHER" });
}

export async function answerTicket(
  id: number,
  adminId: number,
  options: { reply?: string | null; status?: TicketStatus; actorRole?: Role },
): Promise<void> {
  const actor = { id: adminId, role: options.actorRole ?? "ADMIN" };
  const set: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (options.reply !== undefined && options.reply !== null) {
    const reply = options.reply.trim();
    if (reply) {
      await addTicketMessage(id, adminId, reply, { actorRole: options.actorRole });
      set.admin_reply = reply;
      set.admin_id = adminId;
    }
  }
  if (options.status) {
    set.status = options.status;
    set.resolved_at = options.status === "resolved" ? new Date().toISOString() : null;
    set.admin_id = adminId;
  }
  const res = await gql<{ update_support_ticket: { returning: { id: number }[] } }>(
    `mutation Answer($id: Int!, $set: support_ticket_set_input!) {
  update_support_ticket(where: { id: { _eq: $id } }, _set: $set) { returning { id } }
}`,
    { id, set },
  );
  if (res.errors) throw new Error(res.errors.map((e) => e.message).join("; "));
  if (!res.data?.update_support_ticket.returning.length) throw new Error("Тикет не найден");

  // Любое действие администратора (ответ, «в работу», завершение) фиксирует,
  // кто первым взял обращение; повторные действия счётчик не меняют.
  const claimed = await gql<{ update_support_ticket: { returning: { id: number }[] } }>(
    `mutation Claim($id: Int!, $adminId: Int!, $at: timestamptz!) {
  update_support_ticket(
    where: { id: { _eq: $id }, claimed_by: { _is_null: true } }
    _set: { claimed_by: $adminId, claimed_at: $at }
  ) { returning { id } }
}`,
    { id, adminId, at: new Date().toISOString() },
  );
  if (claimed.errors) throw new Error(claimed.errors.map((e) => e.message).join("; "));

  if (options.status) await publishTicketUpdate(id, actor);
}

/**
 * Удаляет завершённое обращение (вместе с перепиской по каскаду).
 * Возвращает тему удалённого обращения для журнала действий.
 */
export async function deleteTicket(id: number, adminId: number): Promise<string> {
  const scope = await ticketScope(id);
  if (!scope) throw new Error("Обращение не найдено");
  if (scope.status !== "resolved") throw new Error("Удалять можно только завершённые обращения");

  const res = await gql<{ delete_support_ticket: { affected_rows: number } }>(
    `mutation RemoveTicket($id: Int!) {
  delete_support_ticket(where: { id: { _eq: $id } }) { affected_rows }
}`,
    { id },
  );
  if (res.errors) throw new Error(res.errors.map((e) => e.message).join("; "));
  if (!res.data?.delete_support_ticket.affected_rows) throw new Error("Обращение не найдено");

  // Строки уже нет — событие рассылаем по скоупу, снятому до удаления
  broadcastTicketUpdate({
    ticketId: id,
    subject: scope.subject,
    authorId: scope.authorId,
    deaneryId: scope.deaneryId,
    actorId: adminId,
    actorRole: "ADMIN",
  });
  return scope.subject;
}
