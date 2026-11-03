import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/format";
import { formatDelta, type NpmDownloadsWorldProps } from "../npm-downloads";

export default function MinimalNpmDownloads({
  packageName,
  points,
  latest,
  total,
  goal,
  goalProgress,
  goalHeight,
  summary,
  className,
}: NpmDownloadsWorldProps) {
  const up = (latest.delta ?? 0) >= 0;

  return (
    <section
      data-ovio-world="minimal"
      aria-label={`${packageName} по неделям`}
      className={cn(
        "flex w-full min-w-0 flex-col gap-6 rounded-(--ovio-radius) border border-(--ovio-line) bg-(--ovio-surface) px-5 py-7 font-(family-name:--ovio-font) text-(--ovio-ink) sm:px-8",
        className,
      )}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2.5 text-[11px] tracking-[0.12em] text-(--ovio-muted) uppercase wrap-anywhere">
            {latest.ago === 0 ? "Занятия за неделю" : `Неделя с ${latest.label}`}
          </div>
          <span className="text-[clamp(34px,11vw,52px)] leading-none tracking-[-0.045em] tabular-nums">
            {formatNumber(latest.downloads)}
          </span>
        </div>
        {latest.delta !== null && (
          <div className={cn("text-[13px]", up ? "text-(--destructive)" : "text-(--success)")}>
            {formatDelta(latest.delta, ["↑ ", "↓ "])}{" "}
            <span className="text-(--ovio-muted)">к предыдущей неделе</span>
          </div>
        )}
      </div>

      <div role="img" aria-label={summary} className="relative flex h-24 items-end gap-1 border-b border-(--ovio-line)">
        {points.map((point, index) => (
          <div key={point.week} className="flex h-full flex-1 items-end">
            <div
              className="w-full"
              style={{
                height: `${(point.height * 100).toFixed(1)}%`,
                backgroundColor: index === points.length - 1 ? "var(--ovio-accent)" : "var(--ovio-faint)",
              }}
            />
          </div>
        ))}
        {goal !== undefined && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-(--ovio-faint)"
            style={{ bottom: `${(goalHeight * 100).toFixed(1)}%` }}
          >
            <span className="absolute -top-4.5 right-0 bg-(--ovio-surface) pl-1.5 text-[11px] text-(--ovio-muted)">
              Цель {formatNumber(goal)}
            </span>
          </div>
        )}
      </div>

      <div className="-mt-3 flex justify-between text-[11px] text-(--ovio-muted)">
        <span>{points[0]?.label}</span>
        <span>{latest.label}</span>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-(--ovio-line-2) pt-4 text-[13px] text-(--ovio-ink-2)">
        <span>
          Всего за {points.length} недель <span className="font-(family-name:--ovio-mono)">{formatNumber(total)}</span>
        </span>
        {goal !== undefined && (
          <span className="ml-auto flex items-center gap-2.5">
            <span aria-hidden className="h-1 w-24 overflow-hidden rounded-full bg-(--ovio-track)">
              <span
                className="block h-full origin-left rounded-full bg-(--ovio-accent)"
                style={{ transform: `scaleX(${goalProgress})` }}
              />
            </span>
            <span className="font-(family-name:--ovio-mono)">
              {formatNumber(goalProgress, { style: "percent" })}
            </span>
            от цели
          </span>
        )}
      </div>
    </section>
  );
}
