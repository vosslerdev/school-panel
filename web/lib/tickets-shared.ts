// Общие для сервера и клиента определения тикетов поддержки.
// Серверная часть — в lib/tickets.ts, она помечена "server-only" и в клиент
// попасть не может; клиентские компоненты берут типы и подписи отсюда.

export type TicketStatus = "new" | "in_progress" | "resolved";

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  new: "новый",
  in_progress: "в работе",
  resolved: "решён",
};

export interface Ticket {
  id: number;
  subject: string;
  body: string;
  status: TicketStatus;
  adminReply: string | null;
  createdAt: string;
  updatedAt: string;
  authorName: string;
  authorEmail: string | null;
}