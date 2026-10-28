---
title: "Лимит MAX_ADMINS — только про глобальных администраторов"
author: Kiryl
date: 2026-10-28
branch: feat/dean-admin-role
cost: { minutes: 45, tokens: 338941 }
touches:
  - nhost/metadata/databases/default/tables/app_user.yaml
  - scripts/apply_relationships.py
  - web/components/AllUsersList.tsx
  - web/components/UserProfileDialog.tsx
  - web/lib/teacher.ts
  - web/lib/users.ts
  - web/app/layout.tsx
  - web/components/EntityBrowser.tsx
  - web/components/PlanningPanel.tsx
  - scripts/create_user.py
---

## Decided
Диалог «Новый администратор» (AllUsersList) заводит и глобального ADMIN, и
DEAN_ADMIN с деканатом. Лимит MAX_ADMINS=5 в web/lib/users.ts действует
только на глобальных: проверка переехала внутрь `if (role === "ADMIN")`,
админы деканатов лимитом не ограничены (их число ограничено числом
деканатов). Кнопка «Администратор» доступна и на пределе.

## Tried and ruled out
Единый лимит на все админские учётки — отклонён: админ деканата не имеет
полного доступа (ADR-001), ограничивать его числом глобальных бессмысленно.

## Watch out
trail check считает «changes MAX_ADMINS 1 → 0» из-за переноса вызова между
ханками диффа — это ложный конфликт, константа не менялась.
