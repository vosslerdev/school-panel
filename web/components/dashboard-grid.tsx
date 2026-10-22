"use client"

import * as React from "react"
import {
  ResponsiveGridLayout,
  useContainerWidth,
  type Layout,
  type ResponsiveLayouts,
} from "react-grid-layout"
import { Grip, RotateCcw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "cn"

import "react-grid-layout/css/styles.css"
import "react-resizable/css/styles.css"

export interface DashboardWidget {
  key: string
  node: React.ReactNode
  minW?: number
  minH?: number
}

type Breakpoint = "lg" | "md"

/**
 * Сетка дашборда: модули перетаскиваются (за «шляпку» сверху карточки),
 * меняют размер мышью за угол, раскладка сохраняется в localStorage браузера
 * и восстанавливается при следующем входе. Кнопка «Сбросить раскладку»
 * возвращает исходную.
 */
export function DashboardGrid({
  storageKey,
  defaultLayouts,
  widgets,
}: {
  storageKey: string
  defaultLayouts: ResponsiveLayouts<Breakpoint>
  widgets: DashboardWidget[]
}) {
  const { width, containerRef, mounted } = useContainerWidth()
  const storageFull = `dash:${storageKey}`
  const [layouts, setLayouts] = React.useState<ResponsiveLayouts<Breakpoint>>(() => {
    try {
      const raw = window.localStorage.getItem(storageFull)
      if (raw) {
        const parsed = JSON.parse(raw) as ResponsiveLayouts<Breakpoint>
        if (Array.isArray(parsed.lg) && parsed.lg.length > 0) return parsed
      }
    } catch {
      // нет доступа к localStorage — работаем с раскладкой по умолчанию
    }
    return defaultLayouts
  })
  const breakpoint: Breakpoint = width >= 1024 ? "lg" : "md"

  const handleLayoutChange = React.useCallback(
    (layout: Layout) => {
      setLayouts((prev) => {
        const next = { ...prev, [breakpoint]: layout }
        try {
          window.localStorage.setItem(storageFull, JSON.stringify(next))
        } catch {
          // переполнение/запрет localStorage — раскладка просто не сохранится
        }
        return next
      })
    },
    [breakpoint, storageFull]
  )

  const reset = () => {
    try {
      window.localStorage.removeItem(storageFull)
    } catch {
      // игнорируем — состояние всё равно сбросится в памяти
    }
    setLayouts(defaultLayouts)
  }

  return (
    <div ref={containerRef}>
      <div className="mb-1 flex items-center justify-end gap-2">
        <span className="text-muted-foreground text-xs">
          Перетаскивайте модули за верхнюю шляпку, меняйте размер за угол
        </span>
        <Button type="button" variant="ghost" size="sm" onClick={reset}>
          <RotateCcw data-icon="inline-start" />
          Сбросить раскладку
        </Button>
      </div>
      {mounted && width > 0 ? (
        <ResponsiveGridLayout
          width={width}
          breakpoint={breakpoint}
          breakpoints={{ lg: 1024, md: 0 }}
          cols={{ lg: 12, md: 6 }}
          layouts={layouts}
          rowHeight={26}
          margin={[12, 12]}
          dragConfig={{ handle: ".widget-drag" }}
          onLayoutChange={handleLayoutChange}
        >
          {widgets.map((w) => (
            <div
              key={w.key}
              className="group/panel relative flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm"
            >
              {/* шляпка внутри карточки: перекрывает шапку, но не соседей */}
              {/* хендл — только пилюля по центру верхней кромки: остальная
                  шапка остаётся кликабельной (кнопки, заголовок) */}
              <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-3 justify-center opacity-0 transition-opacity group-hover/panel:opacity-100">
                <div
                  className="widget-drag pointer-events-auto flex cursor-grab items-center rounded-b-md border border-t-0 bg-muted/90 px-1.5 py-0.5 text-muted-foreground active:cursor-grabbing"
                  title="Перетащите, чтобы переставить"
                >
                  <Grip className="size-3" />
                </div>
              </div>
              <div className="h-full min-h-0 overflow-auto [&>*]:h-full [&>*]:border-0 [&>*]:shadow-none [&>*]:ring-0">
                {w.node}
              </div>
            </div>
          ))}
        </ResponsiveGridLayout>
      ) : null}
    </div>
  )
}

export type { Layout }
export function widgetClassNames(extra?: string): string {
  return cn("h-full", extra)
}
