"use client"

import * as React from "react"
import {
  ResponsiveGridLayout,
  useContainerWidth,
  type Layout,
  type ResponsiveLayouts,
} from "react-grid-layout"
import { Grip, Pencil, RotateCcw } from "lucide-react"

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

// Ширина, ниже которой дашборд — статичная стопка без перестановки:
// тянуть и ресайзить модули на телефоне неудобно и ломает вёрстку.
const MOBILE_MAX_WIDTH = 768

/**
 * Сетка дашборда. На десктопе модули перетаскиваются и меняют размер, но
 * только в режиме правки — включается кнопкой «Изменить раскладку».
 * Раскладка хранится в localStorage браузера. На мобильной ширине виджеты
 * показываются статичной стопкой: возможность адаптировать их у
 * пользователя отсутствует.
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
  // Инициализатор состояния выполняется и на сервере, и при гидрации: читать
  // localStorage здесь нельзя — расхождение с серверной разметкой ломает
  // гидрацию (модули наложатся друг на друга). Сохранённая раскладка
  // подставляется после монтирования, до отрисовки сетки.
  const [layouts, setLayouts] = React.useState<ResponsiveLayouts<Breakpoint>>(defaultLayouts)
  const [restored, setRestored] = React.useState(false)
  const [editMode, setEditMode] = React.useState(false)
  const breakpoint: Breakpoint = width >= 1024 ? "lg" : "md"
  const isMobile = width > 0 && width < MOBILE_MAX_WIDTH

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageFull)
      if (raw) {
        const parsed = JSON.parse(raw) as ResponsiveLayouts<Breakpoint>
        if (Array.isArray(parsed.lg) && parsed.lg.length > 0) setLayouts(parsed)
      }
    } catch {
      // нет доступа к localStorage — работаем с раскладкой по умолчанию
    }
    setRestored(true)
  }, [storageFull])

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

  const frameClass =
    "h-full min-h-0 overflow-auto [&>*]:h-full [&>*]:border-0 [&>*]:shadow-none [&>*]:ring-0"

  // --- мобильная версия: статичная стопка без перестановки ---
  if (isMobile) {
    return (
      <div ref={containerRef}>
        <div className="grid gap-3">
          {widgets.map((w) => (
            <div
              key={w.key}
              className="overflow-hidden rounded-xl border border-border bg-card shadow-sm"
            >
              {w.node}
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef}>
      <div className="mb-1 flex items-center justify-end gap-2">
        <span
          className={cn(
            "text-xs transition-opacity",
            editMode ? "text-foreground" : "text-muted-foreground opacity-0"
          )}
        >
          Тяните модули за пилюлю сверху, размер — за угол
        </span>
        {editMode && (
          <Button type="button" variant="ghost" size="sm" onClick={reset}>
            <RotateCcw data-icon="inline-start" />
            Сбросить
          </Button>
        )}
        <Button
          type="button"
          variant={editMode ? "default" : "outline"}
          size="sm"
          onClick={() => setEditMode((v) => !v)}
        >
          <Pencil data-icon="inline-start" />
          {editMode ? "Готово" : "Изменить раскладку"}
        </Button>
      </div>
      {mounted && width > 0 && restored ? (
        <ResponsiveGridLayout
          width={width}
          breakpoint={breakpoint}
          breakpoints={{ lg: 1024, md: 0 }}
          cols={{ lg: 12, md: 6 }}
          layouts={layouts}
          rowHeight={26}
          margin={[12, 12]}
          dragConfig={{ enabled: editMode, handle: ".widget-drag" }}
          resizeConfig={{
            enabled: editMode,
            handles: editMode ? ["se"] : [],
            handleComponent: (axis, ref) => (
              <span ref={ref} className="widget-resize-handle" data-axis={axis} aria-hidden />
            ),
          }}
          onLayoutChange={handleLayoutChange}
        >
          {widgets.map((w) => (
            <div
              key={w.key}
              className="group/panel relative flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm"
            >
              {/* пилюля-хендл видна только в режиме правки и по центру верхней
                  кромки: кнопки и заголовок карточки остаются кликабельными */}
              {editMode && (
                <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-3 justify-center opacity-70 transition-opacity">
                  <div className="widget-drag pointer-events-auto flex cursor-grab items-center rounded-b-md border border-t-0 bg-muted/90 px-1.5 py-0.5 text-muted-foreground active:cursor-grabbing">
                    <Grip className="size-3" />
                  </div>
                </div>
              )}
              <div
                className={cn(
                  "min-h-0 flex-1",
                  // в режиме правки контент не скроллится: размер ячейки видно честно
                  editMode ? "overflow-hidden" : frameClass
                )}
              >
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
