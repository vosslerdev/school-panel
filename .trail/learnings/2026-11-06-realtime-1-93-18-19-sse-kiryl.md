---
title: "Realtime 1.93.18–19: SSE в BFF, взятие тикетов claimed_by, меню panelui, уведомление преподавателю"
author: Kiryl
date: 2026-11-06
branch: master
cost: { minutes: 29, tokens: 171104 }
touches:
  - web/lib/ticket-realtime.ts
  - web/app/api/tickets/stream/route.ts
  - web/components/TicketRealtimeBridge.tsx
  - web/app/(panel)/layout.tsx
  - web/components/TicketForm.tsx
  - web/components/AlertsBoard.tsx
  - web/hooks/use-active-ticket-count.ts
  - docker-compose.yml
  - web/package.json
  - CHANGELOG.md
---

Две задачи одной сессии: перевод realtime тикетов с WS-сервиса на SSE (1.93.18, ADR-003) и блок фич 1.93.19 (взятие тикета, браузерное уведомление, меню действий).

## Decided
- SSE: GET /api/tickets/stream (ReadableStream, cookie nm_at, события ready/ticket_updated/expired, пинг `: ping` 25с, retry 3000); publishTicketUpdate после createTicket/addTicketMessage/answerTicket/deleteTicket; мост TicketRealtimeBridge смонтирован в layout панели, шлет window "tickets-changed"; consumers не менялись, опрос-страховка 15с. services/ticket-ws и порт 3001 удалены.
- Взятие тикета: миграция 1795200000000 (claimed_by→app_user, claimed_at, бэкфилл admin_id/updated_at), relationship claimer. Любое действие админа (ответ/в работу/завершение) ставит claimed_by один раз (update where claimed_by is null). Показ: шапка обращения + строки сайдбара «взял X · N назад» / «не взят · N с создания» (ticketElapsed в tickets-shared).
- Событие SSE несёт ticketId/subject/actorId/actorRole: мост показывает преподавателю Notification «Ответ поддержки» (клик → /help/ticket?ticket=N), свои действия молчат; permission спрашивает ReminderBell.
- Меню panelui Menu (установлено из web-реестра shadcn-аддоном) в шапке обращения вместо кнопок: В работу / Завершить (с отправкой набранного ответа) / Открыть заново / Удалить из списка. Удаление — только глобальный ADMIN (delete-право в Hasura только у ADMIN), только resolved (проверка на сервере), каскад сообщений, writeAudit «Удалено завершённое обращение».
- В lint проекта пустые interface-алиасы запрещены: после shadcn-установки panelui-компонента его `interface X extends Y {}` надо переводить на `type X = Y`.

## Tried and ruled out
- Модуль-локальный Set подписчиков в шине: в next dev маршруты собираются отдельными бандлами, публикация и стрим получали разные копии модуля — события не доходили. Лечится хранением Set на globalThis (один на процесс, прод тот же).
- Прямые curl в Constellation/Hasura с секретом из .env: работающие контейнеры принимают дефолтный nhost-admin-secret, а не значение из .env — при локальных проверках пробовать дефолт.

## Watch out
- trail check даёт ложные конфликты по ключевым словам (dean admin / api ticket / panelui web) — против реальных решений ничего не нарушено.
- nginx для стрима: X-Accel-Buffering no шлёт сам endpoint; idle-таймаут прокси должен быть > 25с.
- claimedBy у учёток без имени показывается email-ом (fallback в toTicket).
