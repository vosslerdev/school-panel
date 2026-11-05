---
title: "Календарь /calendar на .dash-канве: Schedule-X перекрашен переменными; устаревшие .next-prod/.next-test валили typecheck"
author: Kiryl
date: 2026-11-05
branch: master
cost: { minutes: 8, tokens: 58754 }
touches:
  - web/app/globals.css
  - web/components/ScheduleCalendar.tsx
  - web/app/(panel)/(teacher)/calendar/page.tsx
  - web/components/TeacherPicker.tsx
---

## Decided
- /calendar переведён на `.dash`-канву (шапка `.dash-header__*` без привета­ния, сериф «Календарь»), сетка — в карточке `pf-card` с моно-шапкой «Расписание» и кнопкой «Добавить занятие» справа.
- Schedule-X НЕ перекрашивается селекторами-переопределениями по классам: тема `@schedule-x/theme-default` целиком на CSS-переменных `--sx-color-*`/`--sx-border`. Под `.dash .sx__calendar-wrapper` переменные ссылаются на dash-токены (`var(--dash-ink)` и т.п.) — тёмная тема получается бесплатно. Событие — пастельный голубой (#e1f3fe/#1f6c9f) в JS-конфиге календаря (hex, не var).
- Тихие структурные правки по классам sx: `.sx__range-heading` — сериф; день/час/тулбар — моно uppercase; «сегодня» — квадрат r6 вместо круга; линия «сейчас» — pale-red.

## Tried and ruled out
- Ловушка typecheck: `pnpm check` упал на `.next-prod/types/validator.ts` и `.next-test/...` — это ОСТАВШИЕСЯ с 13 окт артефакты сборки со старым списком маршрутов; tsc инкрементален (`"incremental": true`) и раньше отдавал кэшированные диагностики, после правок маршрута перечитал файлы и увидел рассинхрон. Лечение: `rm -rf .next-prod .next-test` (gitignored, сборка пересоздаст).

## Watch out
- TeacherPicker (карточка) остался для SubjectsManager; в календаре для админа — инлайн-селект в тулбаре `cal-toolbar` (свой fetch /api/entities/teacher options).
- tsconfig.json осознанно включает `.next-prod|test/types` — если снова упадёт на validator.ts, это снова устаревшие артефакты, не код.
