---
title: "Realtime тикетов: WS-сервис — это канал инвалидации, не чат; вердикт — SSE внутри Next.js BFF"
author: Kiryl
date: 2026-11-06
branch: master
cost: { minutes: 4, tokens: 41634 }
touches:
  - services/ticket-ws/server.js
  - web/lib/ticket-realtime.ts
  - web/components/TicketRealtimeBridge.tsx
---

Разбирали вопрос «перевести чаты тикетов с WebSocket на SSE — есть ли смысл» (страница /alerts, тикеты).

## Decided
- Текущий realtime — не транспорт сообщений, а сигнал «обновись»: services/ticket-ws/server.js (порт 3001) рассылает только {type:"ticket_updated", ticketId}; TicketRealtimeBridge превращает его в window-событие `tickets-changed`, а сами данные все потребители (TicketForm, AlertsBoard, TicketSidebar, use-active-ticket-count) тянут обычным fetch. В server.js НЕТ socket.on("message") — канал односторонний, единственное преимущество WS не используется.
- Рекомендация (ждёт решения Kiryl): SSE-эндпоинт внутри Next.js BFF (`web/app/api/tickets/stream/route.ts`, ReadableStream + request.signal.onabort, cookie `nm_at` авторизует сам), publishTicketUpdate в web/lib/ticket-realtime.ts → in-memory EventEmitter вместо POST на :3001. Событие `tickets-changed` сохранить — тогда потребители не меняются вообще. После этого services/ticket-ws, публичный порт 3001, TICKET_WS_INTERNAL_SECRET / TICKET_WS_ALLOWED_ORIGINS / NEXT_PUBLIC_TICKET_WS_URL удаляются.

## Tried and ruled out
- Отдельный WS-сервис как есть: в проде требует открытый порт 3001 + отдельный wss/TLS-путь за nginx, ручной парс cookie из handshake и origin-allowlist — всё это same-origin SSE снимает.

## Watch out
- nginx: proxy_buffering off (или X-Accel-Buffering: no) + щедрый proxy_read_timeout; keepalive `: ping` каждые ~25–30с, иначе прокси режет по idle.
- Next 15 route handler со стримом официально поддержан, self-hosted docker — serverless-лимитов нет; handler динамический (чтение cookies), отписка по request.signal.
- Fan-out in-memory — на процесс: при нескольких инстансах Next понадобится Postgres LISTEN/NOTIFY или Redis (у текущего ticket-ws то же ограничение, не регресс).
- Нативный EventSource не умеет кастомные заголовки: для cookie-auth ок, но мобильному клиенту (Expo) потребуется fetch-based SSE или short-lived токен в query.
