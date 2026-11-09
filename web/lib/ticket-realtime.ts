import "server-only";

import { gqlAdmin } from "@/lib/graphql";
import type { Role } from "@/lib/jwt";
import type { TicketQueue } from "@/lib/tickets-shared";

// Realtime тикетов (ADR-003): после мутации BFF публикует событие в in-process
// шину, а GET /api/tickets/stream раздаёт его подписчикам по SSE. Отдельный
// websocket-сервис и открытый порт не нужны: мутации и стрим живут в одном
// Next.js-процессе. При запуске нескольких инстансов шину придётся вынести
// в Redis/Postgres NOTIFY — см. ADR-003.

export interface TicketUpdateEvent {
  ticketId: number;
  subject: string;
  authorId: number;
  deaneryId: number | null;
  assignedToRole: TicketQueue;
  /** Кто вызвал изменение; своё событие браузерное уведомление не показывает. */
  actorId: number | null;
  actorRole: Role | null;
}

/** Тема, статус и скоуп обращения — рассылка и удаление берут из этого. */
export interface TicketScope {
  subject: string;
  status: string;
  authorId: number;
  deaneryId: number | null;
  assignedToRole: TicketQueue;
}

type Listener = (event: TicketUpdateEvent) => void;

// В dev-режиме Next собирает маршруты отдельными бандлами, и каждый получил бы
// собственную копию модуля с пустым Set — публикация из мутации не доходила бы
// до стрима. Держим набор подписчиков на globalThis: один на процесс.
const globalStore = globalThis as unknown as { __ticketRealtimeListeners?: Set<Listener> };
const listeners = globalStore.__ticketRealtimeListeners ?? new Set<Listener>();
globalStore.__ticketRealtimeListeners = listeners;

/** Подписка SSE-стрима; возвращает отписку. */
export function subscribeTicketUpdates(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function broadcastTicketUpdate(event: TicketUpdateEvent): void {
  for (const listener of listeners) listener(event);
}

export async function ticketScope(ticketId: number): Promise<TicketScope | null> {
  const result = await gqlAdmin<{
    ticket: {
      subject: string;
      status: string;
      user_id: number;
      assigned_to_role: TicketQueue;
      user: {
        deanery_id: number | null;
        teacher: { department: { deanery_id: number } | null } | null;
      } | null;
    } | null;
  }>(
    `query TicketRealtimeScope($id: Int!) {
  ticket: support_ticket_by_pk(id: $id) {
    subject
    status
    user_id
    assigned_to_role
    user { deanery_id teacher { department { deanery_id } } }
  }
}`,
    { id: ticketId },
  );
  const ticket = result.data?.ticket;
  if (!ticket) return null;
  return {
    subject: ticket.subject,
    status: ticket.status,
    authorId: ticket.user_id,
    deaneryId: ticket.user?.teacher?.department?.deanery_id ?? ticket.user?.deanery_id ?? null,
    assignedToRole: ticket.assigned_to_role,
  };
}

export async function publishTicketUpdate(
  ticketId: number,
  actor?: { id: number; role: Role },
): Promise<void> {
  try {
    const scope = await ticketScope(ticketId);
    if (scope) {
      broadcastTicketUpdate({
        ticketId,
        subject: scope.subject,
        authorId: scope.authorId,
        deaneryId: scope.deaneryId,
        assignedToRole: scope.assignedToRole,
        actorId: actor?.id ?? null,
        actorRole: actor?.role ?? null,
      });
    }
  } catch (error) {
    console.warn("ticket realtime: publish failed", error instanceof Error ? error.message : error);
  }
}
