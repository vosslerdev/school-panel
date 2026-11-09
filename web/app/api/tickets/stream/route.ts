import { NextRequest } from "next/server";

import { ACCESS_COOKIE } from "@/lib/auth-constants";
import { isDemoMode } from "@/lib/demo";
import { verifyAccessToken } from "@/lib/jwt";
import { subscribeTicketUpdates, TicketUpdateEvent } from "@/lib/ticket-realtime";

// SSE-стрим обновлений тикетов (ADR-003). Авторизация — тем же access-JWT из
// httpOnly-cookie, что и у остальных BFF-роутов; same-origin, поэтому отдельный
// порт и allowlist origin'ов не нужны. Живёт не дольше access-токена: по
// истечении шлём `expired`, мост продлевает пару токенов и открывает заново.

export const dynamic = "force-dynamic";

/** Keepalive-комментарий, чтобы прокси не закрыли соединение по idle. */
const HEARTBEAT_MS = 25_000;

interface Identity {
  userId: number;
  role: "ADMIN" | "TEACHER" | "DEAN_ADMIN";
  deaneryId?: number;
}

/** Автор и ADMIN получают всё; DEAN_ADMIN — только текущую очередь своего деканата. */
function allows(identity: Identity, event: TicketUpdateEvent): boolean {
  return (
    identity.role === "ADMIN" ||
    identity.userId === event.authorId ||
    (identity.role === "DEAN_ADMIN" &&
      identity.deaneryId === event.deaneryId &&
      event.assignedToRole === "DEAN_ADMIN")
  );
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  const claims = isDemoMode()
    ? { sub: "2", role: "TEACHER" as const, iat: 0, exp: 4_102_444_800 }
    : token ? verifyAccessToken(token) : null;
  if (!claims) return new Response("Unauthorized", { status: 401 });

  const identity: Identity = {
    userId: Number(claims.sub),
    role: claims.role,
    deaneryId: claims.deaneryId,
  };

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let expiry: ReturnType<typeof setTimeout> | null = null;
  let closed = false;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (heartbeat) clearInterval(heartbeat);
    if (expiry) clearTimeout(expiry);
    unsubscribe?.();
    unsubscribe = null;
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // поток уже закрыт клиентом — вычистимся через abort/cancel
        }
      };

      // Пауза ре-коннекта после обрыва сети и подтверждение живости стрима
      send("retry: 3000\n\n");
      send("event: ready\ndata: {}\n\n");

      unsubscribe = subscribeTicketUpdates((event) => {
        if (allows(identity, event)) {
          // subject и actor нужны клиенту: мост показывает уведомление об
          // ответе поддержки, а своё собственное действие не подсвечивает
          const data = JSON.stringify({
            ticketId: event.ticketId,
            subject: event.subject,
            actorId: event.actorId,
            actorRole: event.actorRole,
          });
          send(`event: ticket_updated\ndata: ${JSON.stringify(data)}\n\n`);
        }
      });

      heartbeat = setInterval(() => send(": ping\n\n"), HEARTBEAT_MS);

      // Access-токен короткий: стрим не переживает его. Предупреждаем клиента
      // событием expired и закрываем — мост обновит токены и вернётся.
      const ttl = Math.max(0, claims.exp * 1000 - Date.now());
      expiry = setTimeout(() => {
        send("event: expired\ndata: {}\n\n");
        cleanup();
        try {
          controller.close();
        } catch {
          // уже закрыт
        }
      }, ttl);

      request.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
