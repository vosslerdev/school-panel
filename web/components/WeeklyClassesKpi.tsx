"use client";

import { formatDelta } from "@/components/ovio/npm-downloads/chart";
import type { DownloadWeek } from "@/components/ovio/npm-downloads/npm-downloads";
import { Kpi } from "@/components/panelui/kpi";
import { formatNumber, formatShortDate } from "@/lib/format";

export function WeeklyClassesKpi({ weeks }: { weeks: DownloadWeek[] }) {
  const latest = weeks.at(-1);
  const previous = weeks.at(-2);
  const current = latest?.downloads ?? 0;
  const delta = previous?.downloads ? (current / previous.downloads - 1) * 100 : null;
  const total = weeks.reduce((sum, week) => sum + week.downloads, 0);
  const firstLabel = weeks[0] ? formatShortDate(weeks[0].week) : "—";
  const latestLabel = latest ? formatShortDate(latest.week) : "—";

  return (
    <Kpi className="dashboard-kpi h-full rounded-[12px] border border-(--dash-hair) bg-(--dash-card) p-5">
      <Kpi.Header>
        <Kpi.Title className="text-[11px] font-medium uppercase tracking-[0.12em]">
          Занятия за неделю
        </Kpi.Title>
        <Kpi.Actions className="text-[11px] text-muted-foreground">
          {weeks.length} недель
        </Kpi.Actions>
      </Kpi.Header>

      <Kpi.Content className="mt-2">
        <Kpi.Stat>
          <Kpi.Value className="text-[clamp(1.75rem,2vw,2.75rem)] leading-none font-extrabold tracking-[-0.02em]">
            {formatNumber(current)}
          </Kpi.Value>
          {delta === null ? (
            <span className="text-xs text-muted-foreground">Нет данных за прошлую неделю</span>
          ) : (
            <Kpi.Trend
              value={delta}
              format={(value) => formatDelta(value)}
              caption="к прошлой неделе"
              className="text-xs"
            />
          )}
        </Kpi.Stat>
      </Kpi.Content>

      <Kpi.Chart
        data={weeks.map((week) => week.downloads)}
        color="primary"
        filled
        height={80}
        className="mt-auto"
        aria-label={`Занятия по неделям: ${weeks.map((week) => week.downloads).join(", ")}`}
      />
      <div className="flex justify-between gap-3 text-[11px] text-muted-foreground" aria-hidden="true">
        <span>{firstLabel}</span>
        <span>{latestLabel}</span>
      </div>

      <Kpi.Separator className="mt-1" />
      <Kpi.Footer className="justify-between text-xs">
        <span>Всего за период</span>
        <span className="font-semibold tabular-nums text-foreground">{formatNumber(total)}</span>
      </Kpi.Footer>
    </Kpi>
  );
}
