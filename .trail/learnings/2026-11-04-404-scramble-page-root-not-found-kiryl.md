---
title: "404 scramble page: root not-found.tsx + report-as-ticket via /api/tickets"
author: Kiryl
date: 2026-11-04
branch: master
cost: { minutes: 5, tokens: 47695 }
touches:
  - web/components/ui/not-found.tsx
  - web/app/not-found.tsx
  - web/lib/tickets.ts
  - web/app/forbidden/page.tsx
  - web/components/TicketForm.tsx
  - web/app/(panel)/(teacher)/help/ticket/page.tsx
  - web/components/ui/button.tsx
---

## Decided
- Глобальная 404 = корневой `web/app/not-found.tsx` (раньше файла не было — рендерился дефолт Next). Он покрывает все маршруты, включая несуществующие внутри групп `(panel)`/`(admin)`.
- Компонент в духе panelui `NotFound` живёт в `web/components/ui/not-found.tsx`: compound (`Code/Title/Description/Actions`), scramble-эффект (re-scramble по hover, отключается при prefers-reduced-motion), на токенах проекта.
- Кнопка «Сообщить о проблеме» — one-click тикет через существующий `POST /api/tickets` `{action:"create", subject, body}`: тема `404: <path>`, в теле path/referrer/UA/время; после успеха кнопка лочится в «Отправлено» против дублей.
## Tried and ruled out
- Тащить настоящую библиотеку panelui из сниппета пользователя — в проекте её нет; адаптировано под местный `Button` (shadcn-стиль, `asChild` через radix Slot + next/link).
- Расширять роли в `/api/tickets` ради репорта с 404 — контракт не меняли: роут пускает только TEACHER/ADMIN, остальные получают честный тост с ошибкой API.
## Watch out
- `createTicket` (`web/lib/tickets.ts`) требует сессию: insert-право Hasura на `support_ticket` — `user_id = X-Hasura-User-Id`, поэтому DEAN_ADMIN/unauth с 404-репорта получат 403/401.
- Лимиты тикета: subject ≤200, body ≤4000 символов.
- Тексты страниц — только русский (app lang="ru"); новый шрифт обязан включать subset cyrillic.
