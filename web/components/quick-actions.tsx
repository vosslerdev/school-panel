import * as React from "react"
import Link from "next/link"

import { cn } from "cn"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export interface QuickActionItem {
  href: string
  label: string
  icon: React.ReactNode
  /** Цвет чипа иконки, hex. */
  color?: string
}

/**
 * Виджет быстрых действий: сетка одинаковых ссылок-кнопок. Сетка
 * auto-fill подстраивается под любую ширину ячейки, поэтому виджет можно
 * тянуть и ужимать без поломки строки.
 */
export function QuickActions({
  items,
  title = "Быстрые действия",
  className,
}: {
  items: QuickActionItem[]
  title?: string
  className?: string
}) {
  return (
    <Card size="sm" className={cn("h-full", className)}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-auto">
        <nav
          aria-label={title}
          className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-1.5"
        >
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-border/70 bg-background/40 px-2.5 py-2 text-sm font-medium transition-colors outline-offset-2 outline-ring hover:bg-muted/70 focus-visible:outline-2"
            >
              <span
                className="grid size-6 shrink-0 place-items-center rounded-md [&>svg]:size-3.5"
                style={{
                  backgroundColor: `${item.color ?? "#3b82f6"}1f`,
                  color: item.color ?? "#3b82f6",
                }}
              >
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          ))}
        </nav>
      </CardContent>
    </Card>
  )
}
