import { motion } from "motion/react";
import { LiquidTabs } from "@/components/ovio/liquid-tabs/liquid-tabs";
import { Avatar } from "@/components/shared/avatar";
import { RollingNumber } from "@/components/shared/rolling-number";
import { motionTokens, useOvioTransition, useReducedMotionSafe } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { PERIOD_LABEL, PERIOD_SHORT, type TopContributorsWorldProps } from "../top-contributors";
import { formatNumber } from "@/lib/format";

export default function MinimalTopContributors({
  people,
  total,
  repo,
  period,
  periods,
  periodButton,
  className,
}: TopContributorsWorldProps) {
  const reduced = useReducedMotionSafe();
  const transition = useOvioTransition(motionTokens.minimal.slow);

  return (
    <section
      data-ovio-world="minimal"
      aria-label={repo ? `Рейтинг занятий: ${repo}` : "Рейтинг занятий"}
      className={cn(
        "@container flex w-full min-w-0 flex-col gap-4.5 rounded-(--ovio-radius) border border-(--ovio-line) bg-(--ovio-surface) px-5 py-7 font-(family-name:--ovio-font) text-(--ovio-ink) @md:px-8",
        className,
      )}
    >
      {(repo || periods.length > 1) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {repo && (
            <span className="min-w-0 font-(family-name:--ovio-mono) text-xs text-(--ovio-muted) wrap-anywhere">
              {repo}
            </span>
          )}
          {periods.length > 1 && (
            <LiquidTabs
              tabs={periods.map((p) => PERIOD_SHORT[p])}
              value={periods.indexOf(period)}
              onValueChange={(next) => periodButton(periods[next]).onClick()}
              label="Период"
              className="ml-auto w-full sm:w-60"
            />
          )}
        </div>
      )}

      <div className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 text-[11px] font-normal tracking-[0.12em] text-(--ovio-muted) uppercase">
          Рейтинг занятий · {PERIOD_LABEL[period]}
        </h3>
        <span className="text-[13px] text-(--ovio-muted)">
          <RollingNumber value={total} /> занятий
        </span>
      </div>

      {people.length === 0 ? (
        <p className="m-0 border-t border-(--ovio-line-2) pt-4 text-sm text-(--ovio-muted)">
          За этот период занятий нет.
        </p>
      ) : (
        <ol className="m-0 list-none border-t border-(--ovio-line-2) p-0">
          {people.map((p, i) => (
            <motion.li
              key={p.login}
              layout={!reduced}
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...transition, delay: reduced ? 0 : i * 0.04 }}
              className="grid grid-cols-[22px_30px_minmax(0,1fr)_minmax(52px,auto)] items-center gap-3 border-b border-(--ovio-line-2) py-2.75 @md:grid-cols-[28px_34px_minmax(0,1fr)_minmax(0,1.2fr)_minmax(60px,auto)] @md:gap-3.5"
            >
              <span className="font-(family-name:--ovio-mono) text-[11px] text-(--ovio-faint)">
                <span className="sr-only">Место </span>
                {String(p.rank).padStart(2, "0")}
              </span>
              <Avatar
                initials={p.initials}
                src={p.avatarUrl}
                className="size-7.5 rounded-full bg-(--ovio-track) text-[11px] font-medium"
              />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium" title={p.name}>
                  {p.name}
                </span>
              </span>
              <span
                aria-hidden
                className="relative hidden h-0.5 overflow-hidden bg-(--ovio-line-2) @md:block"
              >
                <motion.span
                  className="absolute inset-0 origin-left bg-(--ovio-ink)"
                  initial={reduced ? false : { scaleX: 0 }}
                  animate={{ scaleX: p.ratio }}
                  transition={{ ...transition, delay: reduced ? 0 : 0.06 + i * 0.04 }}
                />
              </span>
              <span className="text-right font-(family-name:--ovio-mono) text-[13px]">
                {formatNumber(p.commits)}
                <span className="sr-only"> занятий</span>
              </span>
            </motion.li>
          ))}
        </ol>
      )}
    </section>
  );
}
