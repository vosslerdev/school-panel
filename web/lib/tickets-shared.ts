// Общие для сервера и клиента определения тикетов поддержки.
// Серверная часть — в lib/tickets.ts, она помечена "server-only" и в клиент
// попасть не может; клиентские компоненты берут типы и подписи отсюда.

export type TicketStatus = "new" | "in_progress" | "resolved";
export type TicketQueue = "DEAN_ADMIN" | "ADMIN";

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  new: "новый",
  in_progress: "в работе",
  resolved: "решён",
};

export const TICKET_QUEUE_LABEL: Record<TicketQueue, string> = {
  DEAN_ADMIN: "администратор деканата",
  ADMIN: "главный администратор",
};

export interface TicketMessage {
  id: number;
  body: string;
  authorName: string;
  isOwn: boolean;
  createdAt: string;
}

export interface Ticket {
  id: number;
  subject: string;
  body: string;
  status: TicketStatus;
  adminReply: string | null;
  messages: TicketMessage[];
  createdAt: string;
  updatedAt: string;
  authorName: string;
  authorEmail: string | null;
  /** Чья очередь должна решить обращение. */
  assignedToRole: TicketQueue;
  /** Кто взял обращение в работу в текущей очереди. */
  claimedBy: string | null;
  /** Момент взятия; null, пока обращение никто не взял. */
  claimedAt: string | null;
  /** Кто и когда передал обращение главному администратору. */
  escalatedBy: string | null;
  escalatedAt: string | null;
}

/** Сколько времени прошло с момента: «5 мин», «2 ч 10 мин», «3 д 4 ч». */
export function ticketElapsed(iso: string): string {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "меньше минуты";
  if (minutes < 60) return `${minutes} мин`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${hours} ч ${minutes % 60} мин` : `${hours} ч`;
  const days = Math.floor(hours / 24);
  return hours % 24 ? `${days} д ${hours % 24} ч` : `${days} д`;
}