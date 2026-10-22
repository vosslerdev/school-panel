import * as React from "react"

import { cn } from "cn"

export interface TickBarProps extends React.ComponentProps<"div"> {
  /** Текущее значение от 0 до max. */
  value: number
  max?: number
  /** Количество делений. */
  segments?: number
  /** CSS-цвет заполненных делений. По умолчанию chart-1. */
  color?: string
  /** CSS-цвет незаполненных делений. По умолчанию muted. */
  trackColor?: string
  /** "tick" — тонкие штрихи, "pill" — широкие скруглённые. */
  shape?: "tick" | "pill"
  /** Последовательное проявление делений при монтировании. */
  animate?: boolean
  /** Общая длительность проявления, мс. */
  animationDuration?: number
}

/** Прогресс из ряда делений, «зажигающихся» до текущего значения. */
function TickBar({
  value,
  max = 100,
  segments = 40,
  color = "var(--chart-1)",
  trackColor,
  shape = "tick",
  animate = false,
  animationDuration = 700,
  className,
  ...props
}: TickBarProps) {
  const fraction = Math.min(1, Math.max(0, value / (max || 1)))
  // любое ненулевое значение зажигает хотя бы одно деление
  const filled = fraction === 0 ? 0 : Math.max(1, Math.round(fraction * segments))

  return (
    <div
      data-slot="tick-bar"
      data-shape={shape}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn(
        "flex w-full",
        shape === "tick" ? "h-5 gap-[3px]" : "h-3 gap-1.5",
        className
      )}
      {...props}
    >
      {Array.from({ length: segments }, (_, index) => {
        const lit = index < filled
        return (
          <span
            key={index}
            data-filled={lit}
            className={cn(
              "bg-muted relative h-full min-w-0 flex-1 overflow-hidden transition-colors",
              shape === "tick" ? "rounded-[1.5px]" : "rounded-full"
            )}
            style={{ backgroundColor: trackColor }}
          >
            {lit ? (
              <span
                className={cn(
                  "absolute inset-0",
                  shape === "tick" ? "rounded-[1.5px]" : "rounded-full",
                  animate && "motion-safe:animate-in motion-safe:fade-in"
                )}
                style={{
                  backgroundColor: color,
                  ...(animate
                    ? {
                        animationDelay: `${(index / Math.max(1, filled)) * animationDuration * 0.8}ms`,
                        animationDuration: `${Math.max(120, animationDuration * 0.25)}ms`,
                        animationFillMode: "both",
                      }
                    : null),
                }}
              />
            ) : null}
          </span>
        )
      })}
    </div>
  )
}

export { TickBar }
