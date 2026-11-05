---
title: "Кабинет на канве: planning/subjects/students/curator + общие примитивы dash-*"
author: Kiryl
date: 2026-11-05
branch: master
cost: { minutes: 13, tokens: 121507 }
touches:
  - web/components/TeacherSelect.tsx
  - web/app/(panel)/(teacher)/planning/page.tsx
  - web/app/(panel)/(teacher)/teacher/subjects/page.tsx
  - web/app/(panel)/(teacher)/teacher/students/page.tsx
  - web/app/(panel)/(teacher)/teacher/curator/page.tsx
  - web/components/TeacherWorkspace.tsx
  - CHANGELOG.md
  - web/components/PlanningPanel.tsx
  - web/components/SubjectsManager.tsx
---

## Decided
- /planning, /teacher/subjects, /teacher/students, /teacher/curator переведены на `.dash`-канву (1.93.5): серверная страница рендерит шапку `dash-header__*` (мета-строка + CurrentDateTime + title/sub + rev-пилюля), клиентский компонент — только тело. Старые Card-хедеры и text-xl заголовки из компонентов убраны.
- Введены ОБЩИЕ примитивы канвы в globals.css: `.dash-card`, `.dash-kicker`, `.dash-head`/`.dash-head__sub`, `.dash-table`, `.dash-tag(--neutral/--green/--yellow/--red нет)`, `.dash-field`/`.dash-select` + компонент web/components/TeacherSelect.tsx (нативный select, сам грузит список). Плюс namespaces `plan-*`, `st-*`, `cur-*`. Новые страницы должны брать dash-* примитивы, а не копировать pf-*/abs-*/coll-*.
- PersonMonogram получил `square` prop (r10 на bg-muted) — для аватаров на канве; дефолт для страниц вне .dash не менялся.
- SVG-карта предметов: цвета через CSS-переменные утилитами TW4 `fill-(--dash-ink)` и т.п. — переменные дают и тёмную тему бесплатно.

## Tried and ruled out
- Кастомные hover-тени/градиенты StudentCard (sky-violet-emerald) — выкинуты: канва требует hairline + r12.

## Watch out
- Диалоги (portal на body) лежат ВНЕ `.dash` — dash-классы на них не действуют, стилизуются глобальными токенами; не пытаться канвить содержимое Dialog.
- В SubjectsManager селектор преподавателя для админа — TeacherSelect в теле (не в шапке): шапка серверная, интерактива там нет.
- `bg-background` у sticky-колонок таблиц на канве даёт цвет страницы, а не карточки — использовать `bg-card`.
