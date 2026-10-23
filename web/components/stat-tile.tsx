import * as React from "react"
import Link from "next/link"

import { cn } from "cn"
import { MetricValue } from "@/components/ui/metric-value"

export interface StatTileProps {
  /** Куда ведёт плитка; без href плитка — просто счётчик. */
  href?: string
  icon: React.ReactNode
  /** Цвет иконки-чипа, hex: фон чипа — тот же цвет с прозрачностью. */
  color?: string
  value: number | string
  label: string
  /** Вторая строка под числом: уточнение счётчика. */
  detail?: React.ReactNode
  className?: string
}

/**
 * Мелкий модуль дашборда: иконка-чип, подпись, крупное число и уточнение.
 * Рамку и фон даёт обёртка ячейки DashboardGrid, поэтому плитка их не рисует;
 * вся плитка — одна ссылка, то есть быстрое действие само по себе.
 */
export function StatTile({
  href,
  icon,
  color = "#3b82f6",
  value,
  label,
  detail,
  className,
}: StatTileProps) {
  const body = (
    <>
      <div className="flex items-center gap-2">
        <span
          className="grid size-7 shrink-0 place-items-center rounded-lg [&>svg]:size-4"
          style={{ backgroundColor: `${color}1f`, color }}
        >
          {icon}
        </span>
        <span className="truncate text-xs font-medium text-muted-foreground">{label}</span>
      </div>
      <div className="mt-auto min-w-0">
        <div className="text-2xl font-semibold tracking-tight">
          <MetricValue value={value} />
        </div>
        {detail ? <div className="mt-0.5 truncate text-xs text-muted-foreground">{detail}</div> : null}
      </div>
    </>
  )
  const classes = cn(
    "flex h-full min-h-0 flex-col gap-2 rounded-xl p-3 transition duration-200",
    href &&
      "outline-offset-2 outline-ring hover:-translate-y-0.5 hover:bg-muted/40 focus-visible:outline-2",
    className,
  )
  if (href) {
    return (
      <Link href={href} className={classes} aria-label={label}>
        {body}
      </Link>
    )
  }
  return <div className={classes}>{body}</div>
}
