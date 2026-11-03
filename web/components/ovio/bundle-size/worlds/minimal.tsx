import { motion } from "motion/react";
import { LiquidTabs } from "@/components/ovio/liquid-tabs/liquid-tabs";
import { RollingNumber } from "@/components/shared/rolling-number";
import { motionTokens, useOvioTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { ARROW, barLabel, formatSize, KB_FORMAT, type BundleSizeWorldProps } from "../bundle-size";
import { formatNumber } from "@/lib/format";

const TREND_COLOR = {
  down: "var(--success)",
  up: "var(--destructive)",
  same: "var(--muted-foreground)",
  first: "var(--muted-foreground)",
};

export default function MinimalBundleSize({
  packageName,
  versions,
  index,
  reading: r,
  tab,
  panel,
  className,
}: BundleSizeWorldProps) {
  const fast = useOvioTransition(motionTokens.minimal.base);
  const slide = useOvioTransition(motionTokens.minimal.slow);

  return (
    <article
      data-ovio-world="minimal"
      className={cn(
        "flex w-full min-w-0 flex-col gap-5.5 rounded-(--ovio-radius) border border-(--ovio-line) bg-(--ovio-surface) px-4 py-6.5 font-(family-name:--ovio-font) text-(--ovio-ink) sm:px-7",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="m-0 min-w-0 font-(family-name:--ovio-mono) text-[13px] font-normal wrap-anywhere">
          {packageName}
        </h3>
        <LiquidTabs
          tabs={versions}
          value={index}
          onValueChange={(next) => tab(next).onClick()}
          label="Выбор месяца"
          className="w-full sm:w-72"
        />
      </div>

      <div {...panel} aria-label={`Данные за ${versions[index]}`} aria-labelledby={undefined} className="flex flex-col gap-5.5">
        <div className="flex items-baseline gap-1.5">
          <RollingNumber
            timing="quick"
            className="text-[52px] leading-none tracking-[-0.045em]"
            value={r.raw}
          />
          <span className="text-lg text-(--ovio-muted)">занятий</span>
        </div>

        <div>
          <div
            role="img"
            aria-label={barLabel(r)}
            className="relative h-1.5 rounded-[3px] bg-(--ovio-line-2) @container"
          >
            <motion.div
              className="absolute inset-0 rounded-[3px]"
              initial={false}
              animate={{
                clipPath: `inset(0 ${(1 - r.fill) * 100}% 0 0 round 3px)`,
                backgroundColor: r.over ? "var(--destructive)" : "var(--ovio-ink)",
              }}
              transition={slide}
            />
            {r.previousFill !== undefined && (
              <motion.div
                aria-hidden
                className="absolute -inset-y-1 left-0 w-[1.5px] bg-(--ovio-faint)"
                initial={false}
                animate={{ x: `${r.previousFill * 100}cqw` }}
                transition={slide}
              />
            )}
          </div>
          <div className="mt-2 flex justify-between gap-2 text-[11px] text-(--ovio-muted)">
            <span>0</span>
            <span>{r.previous && `${r.previous.version}: ${formatSize(r.previous.raw)}`}</span>
            <span>{formatSize(r.scale)}</span>
          </div>
        </div>

        <dl className="m-0 flex flex-col text-[13px]">
          <Row label="Присутствия" value={formatSize(r.gzip)} />
          {r.brotli !== undefined && <Row label="Пропуски" value={formatSize(r.brotli)} />}
          {r.dependencies !== undefined && <Row label="Занятия" value={formatNumber(r.dependencies)} />}
        </dl>

        <motion.div
          className="text-[13px] leading-5.25"
          initial={false}
          animate={{ color: TREND_COLOR[r.trend] }}
          transition={fast}
        >
          {ARROW[r.trend]}{" "}
          {(r.trend === "down" || r.trend === "up") && <>{formatNumber(r.delta, KB_FORMAT)}% </>}
          <span className="text-(--ovio-muted)">
            {r.previous
              ? r.trend === "same"
                ? `столько же, как в ${r.previous.version}`
                : `${r.trend === "down" ? "меньше" : "больше"}, чем в ${r.previous.version}`
              : "первый месяц в выборке"}
          </span>
        </motion.div>
      </div>
    </article>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-t border-(--ovio-line-2) py-2.5">
      <dt className="text-(--ovio-muted)">{label}</dt>
      <dd className="m-0 font-(family-name:--ovio-mono) tabular-nums">{value}</dd>
    </div>
  );
}
