---
title: "Дашборды 1.85.0: минимализм, лента активности из audit_log, приветствие"
author: Kiryl
date: 2026-11-03
branch: master
cost: { minutes: 29, tokens: 254858 }
touches:
  - CHANGELOG.md
  - web/app/(panel)/(admin)/page.tsx
  - web/app/(panel)/(teacher)/workspace/page.tsx
  - web/app/globals.css
  - web/app/layout.tsx
  - web/components/ActivityFeed.tsx
  - web/components/AttendanceOvioDashboard.tsx
  - web/components/DashboardGreeting.tsx
  - web/components/DashboardHeader.tsx
  - web/components/SwissDashboardHeader.tsx
---

## Decided
- Скин дашбордов: премиальный утилитарный минимализм вместо Swiss 1.84.0; сериф — Playfair Display, НЕ Newsreader (у Newsreader нет кириллического сабсета в next/font — ts упадёт; правило «шрифты только в layout.tsx с subsets: cyrillic» снова подтвердилось).
- Лента активности дашборда = журнал audit_log. Роли TEACHER читать audit_log нельзя, поэтому getDashboardActivity (web/lib/audit.ts) идёт от admin-секрета с фильтром actor_id: администратор видит всех, преподаватель — только себя. Страницы-серверы маппят строки в TimelineEvent (web/components/ActivityFeed.tsx, toActivityEvents) и прокидывают пропсом.
- Компоненты реестра Ovio (Timeline, TextReveal) вставлены как есть; их зависимость @/lib/motion-tokens вынесена в web/lib/motion-tokens.ts (motion@14 уже в зависимостях) — будущие дропы реестра переиспользуют этот файл.
- Раскладка: 5 виджетов в один ряд (repeat(5) от 1280px, 3 от 768px, 1 на мобиле); полоса отчётов фиксированной высоты 34rem (Changelog слева 2fr, лента справа 3fr), обе карточки прокручиваются внутри себя.

## Tried and ruled out
- Дергать CSS-модули Timeline из globals.css по классам — невозможно (хэш классов); вместо этого таргетим стабильные атрибуты [data-scrolls] и [role="region"] для «заполни карточку».

## Watch out
- Timeline фиксирует timeZone="Europe/Minsk", now={Date.now()} с сервера — иначе SSR/гидратация разъедутся по меткам дней.
- Удаляя/переименовывая общий компонент в worktree, проверяй основную копию: там остался битый импорт SwissDashboardHeader, который валил dev-сервер на master (лечилось git restore).
