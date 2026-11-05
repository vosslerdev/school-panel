---
title: "Дашборды: одна гарнитура Manrope на всю .dash-канву (Playfair и моно убраны)"
author: Kiryl
date: 2026-11-05
branch: master
cost: { minutes: 10, tokens: 92726 }
touches:
  - web/app/globals.css
  - web/app/layout.tsx
  - web/components/DashboardHeader.tsx
  - CHANGELOG.md
  - web/components/AttendanceOvioDashboard.tsx
  - web/components/DashboardGreeting.tsx
---

## Decided
- Пользователь признал смешение трёх гарнитур (Playfair Display + JetBrains Mono + Manrope) на .dash-канве некрасивым; директива: один шрифт, один стиль. Скин 1.93.4: вся канва — Manrope, иерархия через кегль/вес/регистр/трекинг.
- Механика: в `.dash` добавлены алиасы `--font-serif: var(--font-sans); --font-mono: var(--font-sans);` — они гасят и сторонние ссылки (schedule-x font-family, ovio-реестр, timeline.module.css `var(--font-mono, monospace)`). В собственных правилах globals.css font-family убраны (наследование), заголовки 500→700, цифры виджетов 700/−0.03em→800/−0.02em, курсив приветствия снят (у Manrope нет курсива — faux-italic дёшево выглядит).
- Playfair_Display удалён из web/app/layout.tsx; JetBrains Mono остался для идентификаторов вне канвы (ключи, пароли, login) — алиас его не трогает за пределами .dash.

## Tried and ruled out
- Править ~25 правил по одному вместо алиасов — хуже: сторонние font-family schedule-x всё равно требуют гашения, и каждое правило продолжало бы врать «var(--font-mono)».

## Watch out
- `.sx__range-heading` и служебные строки сетки обязаны сохранять явный `font-family: var(--font-sans)` — schedule-x задаёт свой шрифт на этих элементах, наследование не сработает.
- Не алиась `--font-mono` глобально (только в .dash): страницы ключей/устройств/импорта честно хотят моно для идентификаторов.
