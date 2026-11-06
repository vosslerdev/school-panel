import "server-only";

import { gql, type Runner } from "@/lib/graphql";

// «Сколько места занимает база данных» — модуль «Хранилище» на /health
// главного администратора. Снимок считает представление db_stat в Postgres
// (миграция 1795000000000_db_stats): pg_database_size — весь файловый след
// базы, pg_class по схеме public — данные таблиц и индексы отдельно.
// Представление трекается как таблица: select есть только у роли ADMIN,
// поэтому DEAN_ADMIN и TEACHER поле в схеме вовсе не видят — gql вернёт
// ошибку, она читается как null и модуль не рисуется.

export interface DbStats {
  /** весь размер базы на диске, байты (pg_database_size) */
  databaseSize: number;
  /** данные таблиц схемы public без индексов, байты */
  dataSize: number;
  /** индексы таблиц схемы public, байты */
  indexesSize: number;
  /** число таблиц в схеме public */
  tablesCount: number;
}

interface DbStatRow {
  database_size: string | number;
  data_size: string | number;
  indexes_size: string | number;
  tables_count: string | number;
}

export async function getDbStats(run: Runner = gql): Promise<DbStats | null> {
  const res = await run<{ db_stat: DbStatRow[] }>(
    `query DbStats {
  db_stat { database_size data_size indexes_size tables_count }
}`,
  );
  const row = res.data?.db_stat?.[0];
  if (res.errors || !row) return null;
  // bigint приходит числом (stringifyNumericTypes = false в nhost.toml),
  // строку принимаем тоже — размеры диска далеки от предела точности.
  return {
    databaseSize: Number(row.database_size),
    dataSize: Number(row.data_size),
    indexesSize: Number(row.indexes_size),
    tablesCount: Number(row.tables_count),
  };
}
