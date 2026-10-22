"use client"

import * as React from "react"
import * as RechartsPrimitive from "recharts"

import { cn } from "cn"

// Контейнер и тултип для графиков recharts в стиле shadcn: цвета берутся
// из конфига через CSS-переменные --color-<ключ>.

export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode
    icon?: React.ComponentType<{ className?: string }>
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<"light" | "dark", string> }
  )
}

type ChartContextProps = {
  config: ChartConfig
}

const ChartContext = React.createContext<ChartContextProps | null>(null)

function useChart() {
  const context = React.useContext(ChartContext)
  if (!context) {
    throw new Error("useChart должен использоваться внутри <ChartContainer />")
  }
  return context
}

function ChartContainer({
  id,
  className,
  children,
  config,
  ...props
}: React.ComponentProps<"div"> & {
  config: ChartConfig
  children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>["children"]
}) {
  const uniqueId = React.useId()
  const chartId = `chart-${id || uniqueId.replace(/:/g, "")}`

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-slot="chart"
        data-chart={chartId}
        className={cn(
          "flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector]:outline-none [&_.recharts-surface]:outline-none",
          className
        )}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        <RechartsPrimitive.ResponsiveContainer>{children}</RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  )
}

const ChartStyle = ({ id, config }: { id: string; config: ChartConfig }) => {
  const colorConfig = Object.entries(config).filter(([, item]) => item.theme || item.color)

  if (!colorConfig.length) {
    return null
  }

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: Object.entries(config)
          .filter(([, item]) => item.theme || item.color)
          .map(([key, item]) => {
            const color = item.theme?.light ?? item.color
            return `[data-chart=${id}] { --color-${key}: ${color}; }`
          })
          .join("\n"),
      }}
    />
  )
}

const ChartTooltip = RechartsPrimitive.Tooltip

type ChartTooltipItem = {
  name?: string
  dataKey?: string | number
  value?: unknown
  color?: string
  payload?: Record<string, unknown>
}

type ChartTooltipContentProps = React.ComponentProps<"div"> & {
  active?: boolean
  payload?: ChartTooltipItem[]
  label?: unknown
  labelFormatter?: (label: unknown) => React.ReactNode
  formatter?: (
    value: unknown,
    name: unknown,
    item: ChartTooltipItem,
    index: number,
    payload: unknown
  ) => React.ReactNode
  nameKey?: string
  hideLabel?: boolean
}

function ChartTooltipContent({
  active,
  payload,
  className,
  labelFormatter,
  formatter,
  nameKey,
  label,
  hideLabel = false,
}: ChartTooltipContentProps) {
  const { config } = useChart()

  if (!(active && payload?.length)) {
    return null
  }

  return (
    <div
      className={cn(
        "border-border/50 bg-background grid min-w-[8rem] items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs shadow-xl",
        className
      )}
    >
      {!hideLabel && label ? (
        <div className="text-foreground leading-none font-medium">{(labelFormatter ? labelFormatter(label) : String(label))}</div>
      ) : null}
      <div className="grid gap-1.5">
        {payload.map((item, index) => {
          const key = `${nameKey || item.name || item.dataKey || "value"}`
          const itemConfig = config[key]
          return (
            <div
              key={String(item.dataKey ?? index)}
              className="text-muted-foreground flex w-full items-center justify-between gap-2 leading-none"
            >
              <div className="flex items-center gap-1.5">
                {itemConfig?.icon ? (
                  <itemConfig.icon className="size-2.5" />
                ) : (
                  <span
                    className="size-2.5 shrink-0 rounded-[2px]"
                    style={{ backgroundColor: item.color }}
                  />
                )}
                {itemConfig?.label ?? item.name}
              </div>
              {formatter ? (
                formatter(item.value, item.name, item, index, item.payload ?? null)
              ) : (
                <span className="text-foreground font-mono font-medium tabular-nums">
                  {typeof item.value === "number" ? item.value.toLocaleString("ru-RU") : String(item.value ?? "")}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export { ChartContainer, ChartStyle, ChartTooltip, ChartTooltipContent }
