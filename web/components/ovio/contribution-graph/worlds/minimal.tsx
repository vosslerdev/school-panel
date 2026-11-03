import { memo, useRef } from "react";
import { motionTokens } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { ContributionGraphWorldProps } from "../contribution-graph";
import { cssEase, dayCellProps, weekColumns, weekScroller, weeksMinWidth } from "../grid";
import { useCellEntrance } from "../use-cell-entrance";
import { unit, type ContributionCell } from "../year";
import { formatNumber } from "@/lib/format";

// Печатная шкала плотности: от волосяной линии к сплошному углю (1-bit ramp).
const SCALE = [
  "var(--ovio-line-2)",
  "rgba(5, 5, 5, 0.28)",
  "rgba(5, 5, 5, 0.52)",
  "rgba(5, 5, 5, 0.76)",
  "#050505",
];
const WEEKDAY_LABELS = ["", "Пн", "", "Ср", "", "Пт", ""];

type CellProps = { cell: ContributionCell; tabbable: boolean; active: boolean };

const Cell = memo(function Cell({ cell, tabbable, active }: CellProps) {
  const p = dayCellProps(cell, tabbable);
  return (
    <div
      {...p}
      className="aspect-square rounded-xs transition-[background-color,box-shadow] duration-200 ease-out motion-reduce:transition-none"
      style={{
        ...p.style,
        background: SCALE[cell.level],
        boxShadow: active ? "0 0 0 1.5px var(--ovio-ink)" : "0 0 0 0px var(--ovio-ink)",
      }}
    />
  );
});

const FADE: Keyframe[] = [
  { opacity: 0, transform: "translateY(3px)" },
  { opacity: 1, transform: "none" },
];
const FADE_TIMING = {
  duration: motionTokens.minimal.slow.duration,
  easing: cssEase(motionTokens.minimal.slow.ease),
  delay: (week: number) => week * 0.006,
};

export default function MinimalContributionGraph({
  year,
  active,
  focusIndex,
  animation,
  grid,
  className,
}: ContributionGraphWorldProps) {
  const enter = animation !== "none";
  const day = active ?? year.best;
  const gridRef = useRef<HTMLDivElement>(null);
  useCellEntrance(gridRef, enter, FADE, FADE_TIMING);

  const minWidth = weeksMinWidth(year.weeks);
  return (
    <section
      data-ovio-world="minimal"
      className={cn(
        "flex w-full min-w-0 flex-col gap-8 rounded-(--ovio-radius) border border-(--ovio-line) bg-(--ovio-surface) px-5 py-7 font-(family-name:--ovio-font) text-(--ovio-ink) sm:px-8",
        className,
      )}
    >
      <div className="flex flex-wrap items-end justify-between gap-8">
        <div>
          <div className="mb-3.5 text-[11px] tracking-[0.12em] text-(--ovio-muted) uppercase">
            Занятия по дням · {Math.round((year.weeks * 7) / 30.4)} мес.
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
            <span className="text-[56px] leading-none font-normal tracking-[-0.04em]">
              {formatNumber(year.total)}
            </span>
            <span className="text-[15px] text-(--ovio-muted)">занятий</span>
          </div>
        </div>
        <dl className="m-0 flex flex-wrap gap-y-4">
          {[
            ["Серия дней с занятиями", `${year.longest}`],
            ["Текущая серия", `${year.current}`],
            ["Чаще всего", year.busiestWeekday],
          ].map(([label, value], i) => (
            <div
              key={label}
              className={cn("border-l border-(--ovio-line) px-4 sm:px-7", i === 2 && "pr-0")}
            >
              <dt className="mb-1.5 text-[11px] text-(--ovio-muted)">{label}</dt>
              <dd className="m-0 text-lg tracking-[-0.02em] sm:text-[22px]">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div {...weekScroller}>
        <div
          className={`@container grid grid-cols-[auto_minmax(0,1fr)] gap-x-1.5 gap-y-2 leading-none text-(--ovio-muted) ${minWidth.className}`}
          style={minWidth.style}
        >
          <div />
          <div
            aria-hidden
            className="grid gap-x-[0.45cqw] text-[clamp(6px,2.2cqw,10px)]"
            style={weekColumns(year.weeks)}
          >
            {year.months
              .filter((m) => m.week <= year.weeks - 4)
              .map((m) => (
                <span
                  key={m.week}
                  className="whitespace-nowrap"
                  style={{ gridColumn: `${m.week + 1} / span 4` }}
                >
                  {m.label}
                </span>
              ))}
          </div>
          <div
            aria-hidden
            className="grid grid-rows-7 gap-y-[0.45cqw] text-[clamp(6px,2.2cqw,10px)]"
          >
            {WEEKDAY_LABELS.map((l, i) => (
              <span key={i} className="flex items-center">
                {l}
              </span>
            ))}
          </div>
          <div
            {...grid}
            ref={gridRef}
            className="grid gap-[0.45cqw]"
            style={weekColumns(year.weeks)}
          >
            {year.rows.map((row, r) => (
              <div key={r} role="row" className="contents">
                {row.map((cell) => (
                  <Cell
                    key={cell.date}
                    cell={cell}
                    tabbable={cell.index === focusIndex}
                    active={cell.index === active?.index}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-(--ovio-line-2) pt-4.5 text-[13px]">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          {!active && <span className="text-(--ovio-muted)">Максимум</span>}
          <span className="font-medium">
            <span className="tabular-nums">{formatNumber(day.count)}</span> {unit(day.count)}
          </span>
          <span className="text-(--ovio-muted)">· {day.label}</span>
        </div>
        <div aria-hidden className="flex items-center gap-1 text-[11px] text-(--ovio-muted)">
          Меньше
          {SCALE.map((c, i) => (
            <span
              key={c}
              className={cn("size-3 rounded-xs", i === 0 && "ml-1", i === 4 && "mr-1")}
              style={{ background: c }}
            />
          ))}
          Больше
        </div>
      </div>
    </section>
  );
}
