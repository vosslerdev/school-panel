---
title: "Сброс паролей DEAN_ADMIN глобальным админом на /profile (1.93.6)"
author: Kiryl
date: 2026-11-05
branch: master
cost: { minutes: 4, tokens: 47270 }
touches:
  - web/app/api/users/password/route.ts
  - web/components/ProfileEditor.tsx
  - web/components/AllUsersList.tsx
  - web/app/api/admins/route.ts
  - web/lib/users.ts
  - CHANGELOG.md
  - scripts/create_user.py
  - web/app/api/auth/change-password/route.ts
  - web/app/(panel)/(shared)/teacher/profile/page.tsx
  - web/app/(panel)/(admin)/profile/page.tsx
---

## Decided
- Матрица прав сброса пароля через /api/users/password (action=reset):
  TEACHER → глобальный ADMIN и DEAN_ADMIN (свой деканат, фильтруется правами
  выборки); DEAN_ADMIN → ТОЛЬКО глобальный ADMIN; ADMIN (глобальный) → только
  скрипт scripts/create_user.py --reset, чтобы не запереть единственный вход.
- Гейт приложенческий (route.ts), НЕ хасурный: у роли ADMIN на app_user
  update_permissions уже filter:{} columns:"*" — разрешение всегда было,
  блокировала только проверка `target.role !== "TEACHER"`.
- DEAN_ADMIN ищется в карточке «Пароль учётной записи» по ПОЧТЕ: строки teacher
  у него нет → телефона в профиле нет, find по телефону его не найдёт.
- loadUsers теперь выбирает app_user.name (ФИО админов), иначе в результатах
  вместо имени показывалась почта.

## Tried and ruled out
- Разрешать DEAN_ADMIN сбрасывать пароли соседям-DEAN_ADMIN своего деканата
  (Hasura-фильтр это позволяет) — не делаем: пользователь просил именно
  главного админа, меньше точек эскалации.

## Watch out
- DEAN_ADMIN-селект на app_user включает колонку name — запрос с ней работает
  под обеими ролями; не добавляйте колонки вне списка разрешений роли.
- Комментарии «сброс пароля в веб-клиенте закрыт» были в 3 местах
  (AllUsersList, api/admins, lib/users.createAdmin) — обновлены; при смене
  правила ищите все копии.
