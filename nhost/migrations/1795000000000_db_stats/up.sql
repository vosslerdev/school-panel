-- Модуль «Хранилище» на /profile: сколько места занимает база данных
-- (CHANGELOG 1.93.7). Снимок — представление db_stat: Hasura трекает его
-- как таблицу, и select-права применяются как табличные — видит только
-- ADMIN (nhost/metadata/databases/default/tables/db_stat.yaml), DEAN_ADMIN
-- и TEACHER модуль не видят. Представление, а не трекаемая функция:
-- Constellation (alpha, AGENTS.md п.5) функцию app_db_stats() в
-- introspection показывала, но валидатор запросов её отвергал
-- («Cannot query field» даже спустя минуты) — таблицы и представления
-- работают.

CREATE VIEW "db_stat" AS
SELECT
    1 AS "id",
    pg_database_size(current_database()) AS "database_size",
    COALESCE(SUM(pg_total_relation_size(c.oid) - pg_indexes_size(c.oid)), 0)::bigint AS "data_size",
    COALESCE(SUM(pg_indexes_size(c.oid)), 0)::bigint AS "indexes_size",
    COUNT(*)::int AS "tables_count"
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind = 'r' AND n.nspname = 'public';
