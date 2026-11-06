---
title: "Выпуск групп и вкладка Архив (1.93.20): graduate_group + картотека на .dash"
author: Kiryl
date: 2026-11-06
branch: master
cost: { minutes: 13, tokens: 135767 }
touches:
  - "web/app/api/entities/[entity]/route.ts"
  - web/components/StudentRosterTools.tsx
  - web/components/EntityBrowser.tsx
  - web/components/SidebarNav.tsx
  - web/app/globals.css
  - web/components/ArchiveTab.tsx
  - web/app/(panel)/(teacher)/teacher/archive/page.tsx
  - web/package.json
  - CHANGELOG.md
  - README.md
---

## Decided
- Выпуск группы = `action: graduate_group` в `/api/entities/student` (ADMIN/DEAN_ADMIN в границах permissions деканата): группа -> `graduated`, её active-студенты -> `archived` одним действием, запись в audit_log. Возврат в работу возвращает только группу — студентов по одному восстанавливает куратор.
- UI выпуска: kebab panelui `Menu` на карточке группы в сводке `/students` (карточка перестроена из `<button>` в div: кнопка выбора + триггер); выпуск — через подтверждающий Dialog, возврат — сразу.
- Вкладка «Архив» `/teacher/archive` (TEACHER/ADMIN): новый `ArchiveTab.tsx` зовёт `/api/teacher {action:"groups_overview", include_archived:true}` и фильтрует graduated-группы. Дизайн — «картотека закрытых дел» на .dash-токенах: классы `ar-strip/ar-card/ar-stamp/ar-list` в globals.css, штамп «Выпущена» на pale-yellow плашке с rotate(-2deg), tabular-nums, каскад pf-rise.

## Tried and ruled out
- Читать affected_rows из update-мутации как истину в последней инстанции: в проекте уже принят конвенции алиас `n`/`returning` (tickets.ts, devices.ts). Пробы показали, что Constellation 0.7.1 возвращает affected_rows корректно и под admin-secret, и под role-JWT — но smoke-метки легко перепутать (повторный выпуск честно даёт 0). Для UI-тостов значения достаточно, критичных проверок на affected_rows не строить.
- Локальный import типа `GroupsOverview` из `web/lib/teacher.ts` в клиентский компонент: файл под `server-only`, TeacherWorkspace объявляет интерфейс локально — ArchiveTab тоже.

## Watch out
- `server-only` модуль в /tmp-скрипте не резолвит зависимости web: мятый HS256-JWT проще делать на голом node:crypto, не на jose.
- В fetch-хелпере smoke-скриптов cookie надо прикладывать условно, иначе «no-cookie» тест молча выполняет мутацию.
- Параллельная правка (удаление преподавателя каскадом) уже сидит в 1.93.20 в CHANGELOG и entities route — записи объединены, версию не бампать дважды.
