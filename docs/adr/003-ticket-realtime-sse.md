---
status: accepted
date: 2026-11-06
accepted_at: 2026-11-06
supersedes: none
---

# ADR 003: Realtime тикетов — SSE из Next.js BFF вместо websocket-сервиса

## Контекст

Переписка по обращениям (1.93.15) должна мгновенно доходить до обеих сторон: автора-преподавателя, глобального администратора и администратора деканата. Задел уже существовал — отдельный Node-сервис `services/ticket-ws`: WebSocket на порту 3001, проверка JWT из httpOnly-cookie при handshake, внутренний `POST /publish` из BFF после мутаций, origin-allowlist, ping-хартбит, закрытие соединения кодом 4001 при истечении токена.

Разбор показал, что канал по сути односторонний: сервер никогда не читает клиентские фреймы, клиент ничего не отправляет. Стрим несёт только сигнал «тикет изменился» — сами данные каждый потребитель тянет обычными BFF-запросами. Единственное преимущество WebSocket, двунаправленность, не использовалось, а платой за него были открытый порт в проде, отдельный wss/TLS-путь за прокси, свой healthcheck, два секрета, allowlist origin'ов и переменные окружения. Мост к тому же не был смонтирован в панель, и обновления фактически держались на опросе раз в 3 секунды.

## Варианты

- **Оставить отдельный websocket-сервис.** Отвергнуто: эксплуатационные расходы ради неиспользуемой двунаправленности; ещё один контейнер, публичный порт и место, где надо не забыть про TLS и allowlist.
- **GraphQL-подписки Constellation/Hasura.** Отвергнуто: браузер по конвенции ходит только в BFF, Constellation 0.7.1 — альфа с отличиями от Hasura (см. `AGENTS.md`), а для сигнала «обновись» пришлось бы отдельно настраивать права подписки на `support_ticket_message` под все роли.
- **SSE-эндпоинт внутри Next.js BFF.** Выбрано: транспорт совпадает с природой канала (сервер → клиент), publisher и стрим живут в одном процессе, авторизация — same-origin cookie без отдельного handshake, `EventSource` переподключается сам.

## Решение

`GET /api/tickets/stream` (route handler, `ReadableStream`) авторизуется access-JWT из cookie `nm_at` тем же `verifyAccessToken`, что и остальные роуты, и шлёт события `ready`, `ticket_updated`, `expired` и keepalive-комментарий `: ping` каждые 25 секунд. `publishTicketUpdate` после мутаций (`createTicket`, `answerTicket`, `addTicketMessage`) запрашивает скоуп тикета в GraphQL и публикует событие in-process в `web/lib/ticket-realtime.ts`; стрим фильтрует рассылку по прежним правилам списков: автор тикета, глобальный `ADMIN`, `DEAN_ADMIN` своего деканата.

Мост `TicketRealtimeBridge` (нативный `EventSource`) смонтирован в layout панели и переводит `ticket_updated` в window-событие `tickets-changed`, на которое подписаны `TicketSidebar`, `TicketForm`, `AlertsBoard` и `useActiveTicketCount`; данные каждый перечитывает сам. Стрим живёт не дольше access-токена (15 минут): по истечении сервер шлёт `expired` и закрывает соединение, мост продлевает пару токенов через `POST /api/auth/refresh` и открывает стрим заново. Опрос каждые 15 секунд остаётся страховкой на случай недоступности стрима. Сервис `ticket-ws`, порт 3001, `TICKET_WS_INTERNAL_SECRET`, `TICKET_WS_ALLOWED_ORIGINS` и `NEXT_PUBLIC_TICKET_WS_URL` удалены.

## Последствия

- Мгновенные обновления переписки, списка и индикатора активных обращений без отдельного сервиса: минус контейнер, публичный порт, два секрета и allowlist.
- За прокси стрим требует отключённой буферизации: endpoint шлёт `X-Accel-Buffering: no`, для nginx этого достаточно; idle-таймаут прокси должен превышать 25-секундный keepalive, иначе соединение будут рваться между пингами.
- Шина in-process привязана к одному инстансу Next.js. При горизонтальном масштабировании публикацию придётся вынести в Redis pub/sub или Postgres `LISTEN/NOTIFY`; до этого момента ограничение то же, что было у websocket-сервиса с его in-memory набором клиентов.
- Нативный `EventSource` не умеет кастомные заголовки: для cookie-авторизации не важно, но мобильному клиенту (Expo) при появлении такой потребности понадобится fetch-based SSE или short-lived токен в query.
- Шина живёт на `globalThis`: в dev Next собирает маршруты отдельными бандлами, и модуль-локальный Set подписчиков развёл бы публикацию и стрим по разным копиям модуля (замечено на smoke-тесте 2026-11-06). Один набор на процесс — одинаково и в dev, и в прод.

## Ссылки

- `web/app/api/tickets/stream/route.ts` — SSE-эндпоинт.
- `web/lib/ticket-realtime.ts` — шина и публикация после мутаций; вызовы из `web/lib/tickets.ts`.
- `web/components/TicketRealtimeBridge.tsx`, `web/app/(panel)/layout.tsx` — мост и монтаж.
- `web/components/TicketForm.tsx`, `web/components/AlertsBoard.tsx`, `web/hooks/use-active-ticket-count.ts`, `web/components/TicketSidebar.tsx` — потребители события.
- ADR 001 — скоуп `DEAN_ADMIN`, по которому фильтруется рассылка.
