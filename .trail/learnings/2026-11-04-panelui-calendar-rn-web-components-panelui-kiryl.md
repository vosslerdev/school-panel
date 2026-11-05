---
title: "panelui Calendar: портирован с RN-референса в web (components/panelui/calendar)"
author: Kiryl
date: 2026-11-04
branch: master
cost: { minutes: 12, tokens: 86013 }
touches:
  - web/components/panelui/calendar/index.tsx
  - web/components/SidebarCalendar.tsx
  - web/app/__calendar-check/page.tsx
  - web/components/ui/popover.tsx
---

## Decided
- Пользовательский референс — panelui-native Calendar (React Native). В web-registry
  panelui его НЕТ, но исходник открыт: `npx panelui-cli@latest init` в пустой папке +
  `add calendar` отдают components/ui/calendar.tsx (1084 строки) и lib/date.ts (580,
  чистый Intl, без RN-зависимостей).
- Сделан порт RN→web: web/components/panelui/calendar/{index.tsx,date.ts}. Логика —
  один в один; заменено только платформенное: View/Pressable/ScrollView→div/button,
  AppState→visibilitychange/focus, hugeicons→lucide, RN Popover→наш radix
  ui/popover (captionLayout="dropdown"), размеры вынесены в CSS-переменные
  --cal-cell/--cal-disc/--cal-radius/--cal-text/--cal-caption (дефолты 40/36/8px как
  в оригинале) — сайдбар ужимает сетку классом, не правкой кода.
- SidebarCalendar теперь на этом Calendar: bordered={false} (сайдбар сам поверхность),
  locale="ru-RU", weekStartsOn="auto" (неделя с понедельника через Intl weekInfo).

## Tried and ruled out
- Первая попытка — заменить на наш react-day-picker ui/calendar.tsx: пользователь
  явно попросил компонент С РЕФЕРЕНСА. Урок: если пользователь дал команду/доку —
  выполнить её буквально, прежде чем объявлять «не существует».

## Watch out
- CalendarProps наследует div-пропсы: onSelect конфликтует с нативным div-событием —
  Omit "children" | "onSelect".
- Для роли gridcell валиден aria-selected, а НЕ aria-pressed (jsx-a11y ругается).
- Папка app/__имя в App Router — приватная (не маршрут): временные страницы без _.
- date.ts копируется как есть; при апдейте panelui переливать из `npx panelui-cli
  update` в той же временной Expo-папке.
