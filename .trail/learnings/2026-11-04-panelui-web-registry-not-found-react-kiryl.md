---
title: "panelui: web-registry — только not-found, календаря нет; ставим свой react-day-picker"
author: Kiryl
date: 2026-11-04
branch: master
cost: { minutes: 7, tokens: 56049 }
touches:
  - web/app/not-found.tsx
  - web/components/panelui/not-found/index.tsx
  - web/components/SidebarCalendar.tsx
  - web/components/SidebarNav.tsx
  - web/app/(panel)/layout.tsx
---

## Decided
- panelui (panelui.dev) — библиотека для React Native/Expo. В её web-registry
  (https://panelui.dev/r/web/<name>.json) есть not-found, но НЕТ calendar
  (404). `npx panelui-cli add calendar` ставит RN-компонент — в web/ не применим.
- Мини-календарь в сайдбаре (SidebarCalendar, над профилем, роли ADMIN/TEACHER)
  построен на нашем components/ui/calendar.tsx — react-day-picker v10 с тем же
  API (selected/onSelect, mode="range", DateRange), ru-локаль, цвета из темы.
- Компактность сетки в сайдбаре — через CSS-переменные RDP на обёртке
  (--rdp-day-width: 2rem, --rdp-day_button-*: 1.55rem, --rdp-outside-opacity),
  центр через [&_.rdp-months]:mx-auto; при collapsible="icon" модуль возвращает
  null (useSidebar().state === "collapsed").

## Tried and ruled out
- Установка panelui calendar в web — ruled out: компонента не существует для web.
- Вставка календаря в SidebarContent — ruled out: пользователь просил именно
  над профилем (SidebarFooter, перед UserMenu).

## Watch out
- panelui not-found (web/components/panelui/not-found/): label — проп
  NotFound.Code, не корня; после реинсталла CLI вернёт пустые interface-ы,
  которые eslint бьёт (правим на type-алиасы); CLI дописывает чужие
  --info/--success/--warning в globals.css — откатили, у нас color="primary".
- Страница /calendar (Schedule-X) не читает дату из URL — выбранный в сайдбаре
  день пока просто подсвечивается; если понадобится навигация, сначала надо
  научить страницу принимать ?date=.
