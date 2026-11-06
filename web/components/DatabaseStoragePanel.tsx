"use client";

import {
  Frame,
  FrameAction,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/panelui/frame";
import {
  RangeMeter,
  RangeMeterLabel,
  RangeMeterScale,
} from "@/components/panelui/range-meter";
import {
  Stat,
  StatBadge,
  StatContent,
  StatLabel,
  StatUnit,
  StatValue,
} from "@/components/panelui/stat";
import type { DbStats } from "@/lib/storage";

// Модуль «Хранилище» на /health: одна большая цифра — размер базы — и под
// ней линейка RangeMeter с долей данных таблиц. Квоты у базы нет, поэтому
// метр показывает состав занятого (данные таблиц против индексов и
// служебных структур), а не «сколько осталось»; badge на стороне строки —
// сколько из этого занимают индексы.

const SIZE_UNITS = ["Б", "КБ", "МБ", "ГБ", "ТБ"] as const;

/** Число и единица по отдельности: единица уходит в Stat.Unit. */
function splitBytes(count: number): { value: string; unit: string } {
  if (!Number.isFinite(count) || count <= 0) return { value: "0", unit: "Б" };
  let size = count;
  let unit = 0;
  while (size >= 1024 && unit < SIZE_UNITS.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const text =
    unit === 0 || size >= 100
      ? String(Math.round(size))
      : size.toFixed(1).replace(".", ",");
  return { value: text, unit: SIZE_UNITS[unit] };
}

function formatBytes(count: number): string {
  const { value, unit } = splitBytes(count);
  return `${value} ${unit}`;
}

function pluralTables(count: number): string {
  const d10 = count % 10;
  const d100 = count % 100;
  if (d10 === 1 && d100 !== 11) return "таблица";
  if (d10 >= 2 && d10 <= 4 && (d100 < 10 || d100 >= 20)) return "таблицы";
  return "таблиц";
}

export function DatabaseStoragePanel({ stats }: { stats: DbStats }) {
  const total = splitBytes(stats.databaseSize);
  // Линейка — доля данных таблиц во всём размере базы, 0–100.
  const share =
    stats.databaseSize > 0
      ? Math.min(100, Math.round((stats.dataSize / stats.databaseSize) * 1000) / 10)
      : 0;

  return (
    <Frame variant="band" className="w-full max-w-sm">
      <FrameHeader>
        <FrameTitle>Хранилище</FrameTitle>
        <FrameAction>
          Postgres · {stats.tablesCount} {pluralTables(stats.tablesCount)}
        </FrameAction>
      </FrameHeader>

      <FramePanel className="gap-4 p-5">
        <Stat>
          <StatContent>
            <StatLabel>Занято</StatLabel>
            <StatValue>
              {total.value}
              <StatUnit>{total.unit}</StatUnit>
            </StatValue>
          </StatContent>
          <StatBadge>Индексы: {formatBytes(stats.indexesSize)}</StatBadge>
        </Stat>

        <div className="flex flex-col gap-2">
          <RangeMeterLabel>Данные таблиц</RangeMeterLabel>
          <RangeMeter
            value={share}
            color="info"
            formatValue={(value) => `${String(value).replace(".", ",")}%`}
            label="Доля данных таблиц в размере базы"
            valueText={`данные таблиц — ${formatBytes(stats.dataSize)} из ${formatBytes(stats.databaseSize)}`}
          />
          <RangeMeterScale start="0" end={`всего ${formatBytes(stats.databaseSize)}`} />
        </div>
      </FramePanel>
    </Frame>
  );
}
