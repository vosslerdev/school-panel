"use client"

import * as React from "react"

import { cn } from "cn"
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { TickBar } from "@/components/ui/tick-bar"
import { MetricValue } from "@/components/ui/metric-value"

export interface ProgressCardProps extends React.ComponentProps<typeof Card> {
  title: string
  icon?: React.ReactNode
  /** Слот в правом верхнем углу, например кнопка меню. */
  action?: React.ReactNode
  value: number
  max: number
  /** Существительное после счётчика: «16/24 checks passing». */
  label?: string
  /** Вторичная статистика справа в футере. */
  detail?: React.ReactNode
  /** CSS-цвет заполненных делений. */
  color?: string
  /** Количество делений. */
  segments?: number
  shape?: "tick" | "pill"
}

/** Компактная карточка прогресса: заголовок с иконкой, шкала, счётчик. */
function ProgressCard({
  title,
  icon,
  action,
  value,
  max,
  label,
  detail,
  color = "var(--foreground)",
  segments = 16,
  shape = "pill",
  className,
  ...props
}: ProgressCardProps) {
  return (
    <Card data-slot="progress-card" size="sm" className={cn("gap-2 py-3", className)} {...props}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm [&>svg]:size-4">
          {icon}
          <span className="truncate">{title}</span>
        </CardTitle>
        {action ? <CardAction>{action}</CardAction> : null}
      </CardHeader>
      <CardContent>
        <TickBar value={value} max={max} segments={segments} shape={shape} color={color} />
      </CardContent>
      {label || detail ? (
        <CardFooter className="justify-between gap-4 text-sm">
          <span className="text-muted-foreground tabular-nums">
            <MetricValue value={value} />/<MetricValue value={max} />
            {label ? ` ${label}` : null}
          </span>
          {detail ? <span className="shrink-0 font-semibold">{detail}</span> : null}
        </CardFooter>
      ) : null}
    </Card>
  )
}

export { ProgressCard }
