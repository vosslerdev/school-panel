"use client"

import * as React from "react"
import { ArrowRight } from "lucide-react"

import { cn } from "cn"
import { type NumberFormat } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import { MetricValue } from "@/components/ui/metric-value"
import { TickBar } from "@/components/ui/tick-bar"

export interface PaymentSummaryRow {
  label: string
  value: React.ReactNode
}

export interface PaymentSummaryCardProps extends React.ComponentProps<typeof Card> {
  metricLabel: string
  value: number
  format?: NumberFormat
  currency?: string
  progress: number
  progressLabel?: string
  segments?: number
  /** CSS-цвет заполненных делений шкалы. */
  color?: string
  legend?: { label: string; color?: string }[]
  title: string
  rows: PaymentSummaryRow[]
  status?: string
  action?: { label: string; href?: string; onClick?: () => void }
}

/** Крупная метрика с сегментной шкалой и компактной сводкой. */
function PaymentSummaryCard({
  metricLabel,
  value,
  format,
  currency,
  progress,
  progressLabel,
  segments = 48,
  color = "var(--chart-1)",
  legend = [],
  title,
  rows,
  status,
  action,
  className,
  ...props
}: PaymentSummaryCardProps) {
  return (
    <Card
      data-slot="payment-summary-card"
      className={cn("gap-0 overflow-hidden py-0", className)}
      {...props}
    >
      <CardHeader className="gap-2.5 border-b py-4 [.border-b]:pb-4">
        <div className="border-l-2 pl-3">
          <span className="text-muted-foreground block text-sm">{metricLabel}</span>
          <MetricValue
            value={value}
            format={format}
            currency={currency}
            className="text-2xl font-semibold tracking-tight"
          />
        </div>
        <div className="relative pt-1">
          {progressLabel ? (
            <span
              className="absolute -top-4 text-xs font-medium tabular-nums whitespace-nowrap"
              style={{
                // правый край подписи прижат к концу заполненной части шкалы
                left: `min(calc(${Math.min(100, Math.max(0, progress))}% + 0.5rem), calc(100% - 0.5rem))`,
                transform: "translateX(-100%)",
              }}
            >
              {progressLabel}
            </span>
          ) : null}
          <TickBar
            value={progress}
            segments={segments}
            color={color}
            animate
            animationDuration={800}
            style={{ height: 24 }}
            className="gap-[3px]"
          />
        </div>
        {legend.length ? (
          <div className="flex gap-5">
            {legend.map((item) => (
              <span key={item.label} className="text-muted-foreground flex items-center gap-2 text-xs">
                <span className="size-2 rounded-full" style={{ backgroundColor: item.color ?? "var(--foreground)" }} />
                <span className="border-b border-dotted">{item.label}</span>
              </span>
            ))}
          </div>
        ) : null}
      </CardHeader>
      <CardContent className="grid gap-3 py-4">
        <h3 className="text-muted-foreground text-sm font-medium">{title}</h3>
        <dl className="grid gap-3 text-sm">
          {rows.map((row) => (
            <div key={row.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="text-right font-medium tabular-nums">{row.value}</dd>
            </div>
          ))}
          {status ? (
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
              <dt className="text-muted-foreground">Статус</dt>
              <dd><Badge variant="secondary" className="rounded-full">{status}</Badge></dd>
            </div>
          ) : null}
        </dl>
      </CardContent>
      {action ? (
        <CardFooter className="pb-4">
          <Button variant="secondary" className="w-full" asChild={Boolean(action.href)} onClick={action.onClick}>
            {action.href ? <a href={action.href}>{action.label}<ArrowRight /></a> : <>{action.label}<ArrowRight /></>}
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  )
}

export { PaymentSummaryCard }
