---
title: "Профиль /teacher/profile: .dash-канва, визитка + вход; ChangePasswordCard влит в LoginSecurityCard"
author: Kiryl
date: 2026-11-05
branch: master
cost: { minutes: 11, tokens: 83373 }
touches:
  - web/app/globals.css
  - web/components/MyProfileEditor.tsx
  - web/components/LoginSecurityCard.tsx
  - web/app/(panel)/(shared)/teacher/profile/page.tsx
  - web/components/ChangePasswordCard.tsx
  - web/app/(panel)/(teacher)/layout.tsx
  - web/app/(panel)/(teacher)/workspace/page.tsx
  - web/components/WorkspaceDashboard.tsx
  - web/components/DashboardHeader.tsx
  - web/app/(panel)/layout.tsx
---

## Decided
- /teacher/profile переведён на язык дашбордов 1.85.0: обёртка `.dash`, шапка переиспользует классы `.dash-header__*` без DashboardGreeting (приветствие — только дашбордам), роль — пилюля `.dash-header__rev`.
- IA: две секции вместо четырёх карточек — «Визитка» (всё, что видят другие: аватар+ФИО+teacher-поля+bio+подарки, ОДНА кнопка сохранения) и «Вход и безопасность» (почта-логин + пароль). Стили — блок `pf-*` в globals.css рядом с `.dash`.
- Dirty-tracking через снимок state (`saved`), кнопка сохранения спит без правок; аватар меняется кликом по квадрату r12 (не круг), «Убрать фото» — точечная ссылка под ним.

## Tried and ruled out
- Клиентский разброс сохранения на 3 партиала (account/teacher/social) — косметика: POST /api/profile action=save принимает любые комбинации полей одним запросом (saveMyProfile). Убрано в пользу одного сохранения визитки.
- Отдельная карточка аватара со своей кнопкой «Сохранить фото» — убрана: аватар едет в общем сохранении визитки.

## Watch out
- ChangePasswordCard.tsx удалён — его логика влита в web/components/LoginSecurityCard.tsx; страница /admin/profile (ProfileEditor) — ДРУГОЙ компонент на другом маршруте, его не трогали.
- Страница общая для TEACHER/ADMIN/DEAN_ADMIN: isTeacher=false прячет teacher-поля, ФИО у админа пишется в app_user.name — пустое имя на сервер не отправляется.
