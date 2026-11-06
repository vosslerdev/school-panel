---
title: "Модуль «Хранилище» на /profile (1.93.7): представление db_stat, не функция"
author: Kiryl
date: 2026-11-05
branch: master
cost: { minutes: 14, tokens: 86233 }
touches:
  - AGENTS.md
  - CHANGELOG.md
  - nhost/metadata/databases/default/tables/app_user.yaml
  - scripts/apply_role_permissions.py
  - web/app/(panel)/(shared)/help/page.tsx
  - web/app/(panel)/(shared)/help/ticket/page.tsx
  - web/app/(panel)/(shared)/teacher/profile/page.tsx
  - web/app/(panel)/(teacher)/absences/page.tsx
  - web/app/(panel)/(teacher)/calendar/page.tsx
  - web/app/(panel)/(teacher)/planning/page.tsx
---

## Decided
- «Сколько места занимает база» = представление db_stat (pg_database_size +
  pg_class по public), миграция 1795000000000, трекается КАК ТАБЛИЦА,
  select только ADMIN → DEAN_ADMIN/TEACHER поле в схеме не видят вовсе
  («Cannot query field»), web/lib/storage.ts читает null и модуль не рисуется.
- panelui stat/frame/range-meter скопированы из web-реестра panelui (там они
  ЕСТЬ, в отличие от calendar) плоскими файлами components/panelui/*.tsx;
  в components.json добавлен реестр @panelui.
- Локальный стек: миграции применяются docker exec psql + запись версии в
  public.nm_schema_migrations (журнал deploy_stand.py, там же имена
  каталогов); metadata — POST localhost:8080/v1/metadata (Constellation на
  8000 metadata-API не имеет, но подтягивает схему с Hasura 8080).

## Tried and ruled out
- Трекаемая функция app_db_stats() RETURNS SETOF db_stat — RULED OUT:
  Constellation 0.7.1 (alpha) функцию в __schema introspection ПОКАЗЫВАЕТ,
  но валидатор запросов отвергает «Cannot query field» стабильно >2 минут;
  таблицы/представления подхватываются за секунды. Представление — рабочий
  путь.
- Запрос размера из web напрямую к Hasura 8080 (там функция работала) —
  ruled out: 8080 в проде может не быть, клиентский трафик идёт только в
  Constellation (AGENTS.md п.4).

## Watch out
- Из web-реестра panelui приходят пустые interface-ы (XProps extends
  ComponentProps {}) — eslint бьёт no-empty-object-type; менять на
  type-алиасы (14 штук в трёх файлах).
- trail check сыплет ложными «brings back panelui web / dean admin» по
  ключевым словам — разбор в обучении
  2026-11-05-trail-check-hover-panelui-calendarcn-kiryl.md.
- COUNT(*) в представлении даёт bigint — для int колонок кастовать ::int.
