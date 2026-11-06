"use client";

import { useEffect } from "react";

import type { Role } from "@/lib/jwt";

// Единственный на панель SSE-мост (ADR-003): слушает /api/tickets/stream и
// переводит серверные события в window-событие "tickets-changed", на которое
// подписаны список, чат и индикатор активных обращений. Данные каждый тянет
// сам — стрим только сообщает, что тикет изменился.
export function TicketRealtimeBridge({ viewer }: { viewer: { id: number; role: Role } }) {
  useEffect(() => {
    let stopped = false;
    let source: EventSource | null = null;
    let retryTimer = 0;
    let attempts = 0;
    let refreshing = false;

    // Ответ поддержки преподавателю — системным уведомлением браузера.
    // Разрешение спрашивает колокольчик напоминаний; своё событие не звенит.
    const notifyAdminReply = (event: Event) => {
      if (viewer.role !== "TEACHER") return;
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      try {
        const data = JSON.parse(String((event as MessageEvent).data)) as {
          ticketId?: number;
          subject?: string;
          actorId?: number | null;
          actorRole?: string | null;
        };
        if ((data.actorRole !== "ADMIN" && data.actorRole !== "DEAN_ADMIN") || data.actorId === viewer.id) return;
        const subject = typeof data.subject === "string" && data.subject.trim() ? data.subject.trim() : "обращение";
        const notification = new Notification("Ответ поддержки", {
          body: `Новое сообщение по обращению «${subject.slice(0, 120)}»`,
          tag: `ticket-${data.ticketId ?? ""}`,
        });
        notification.onclick = () => {
          window.focus();
          if (Number.isSafeInteger(data.ticketId)) window.location.assign(`/help/ticket?ticket=${data.ticketId}`);
        };
      } catch {
        // незнакомый формат события — просто обновимся
      }
    };

    const connect = () => {
      if (stopped) return;
      source = new EventSource("/api/tickets/stream");

      source.addEventListener("ticket_updated", (event) => {
        window.dispatchEvent(new Event("tickets-changed"));
        notifyAdminReply(event);
      });

      // Access-токен истёк: продлеваем пару токенов и открываем стрим заново
      source.addEventListener("expired", () => {
        source?.close();
        void refreshThenConnect();
      });

      source.onerror = () => {
        if (stopped) return;
        if (source?.readyState === EventSource.CLOSED) {
          // 401/5xx — браузер сам ретраить не будет, идём через refresh
          source.close();
          void refreshThenConnect();
        }
        // CONNECTING = обрыв сети или рестарт сервера — браузер переподключится сам
        else attempts = 0;
      };
    };

    const refreshThenConnect = async () => {
      if (stopped) return;
      if (!refreshing) {
        refreshing = true;
        try {
          await fetch("/api/auth/refresh", { method: "POST" });
        } catch {
          // не продлили — попробуем всё равно, 401 вернёт нас сюда же
        } finally {
          refreshing = false;
        }
      }
      attempts += 1;
      retryTimer = window.setTimeout(connect, Math.min(1000 * attempts, 5000));
    };

    connect();
    return () => {
      stopped = true;
      window.clearTimeout(retryTimer);
      source?.close();
    };
  }, [viewer.id, viewer.role]);

  return null;
}
