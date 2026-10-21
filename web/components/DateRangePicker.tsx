"use client";

import { useState } from "react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { CalendarRange, X } from "lucide-react";
import type { DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export interface AbsencesRangeValue {
  from?: string;
  to?: string;
}

function toDates(value: AbsencesRangeValue): DateRange | undefined {
  if (!value.from && !value.to) return undefined;
  // полдень, чтобы не спотыкаться о сдвиги часового пояса при конвертации
  return {
    from: value.from ? new Date(`${value.from}T12:00:00`) : undefined,
    to: value.to ? new Date(`${value.to}T12:00:00`) : undefined,
  };
}

function fromDates(range: DateRange): AbsencesRangeValue {
  return {
    from: range.from ? format(range.from, "yyyy-MM-dd") : undefined,
    to: range.to ? format(range.to, "yyyy-MM-dd") : undefined,
  };
}

function ruDate(iso?: string): string {
  return iso ? format(new Date(`${iso}T12:00:00`), "d MMM yyyy", { locale: ru }) : "";
}

/**
 * Фильтр «с какого по какое число» на кастомном календаре (react-day-picker):
 * кнопка с периодом открывает поповер с календарём диапазона. Пустое
 * значение — «всё время».
 */
export function DateRangePicker({
  value,
  onChange,
  className,
}: {
  value: AbsencesRangeValue;
  onChange: (value: AbsencesRangeValue) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = toDates(value);
  const active = Boolean(value.from || value.to);

  const label = active
    ? `с ${ruDate(value.from) || "…"} по ${ruDate(value.to) || "…"}`
    : "Все время";

  return (
    <div className={`flex items-center gap-1 ${className ?? ""}`}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Период пропусков"
            className={active ? "border-primary/50 font-medium" : undefined}
          >
            <CalendarRange data-icon="inline-start" />
            {label}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto p-3">
          <Calendar
            mode="range"
            numberOfMonths={2}
            defaultMonth={selected?.from}
            selected={selected}
            onSelect={(range) => {
              // диапазон применяем, когда выбраны обе границы; одна — ожидание ввода
              if (range?.from && range?.to) onChange(fromDates(range));
            }}
            footer={
              <div className="mt-2 flex items-center justify-between gap-2 border-t pt-2">
                <span className="text-xs text-muted-foreground">
                  {selected?.from && !selected?.to ? "Выберите вторую дату" : "Пропуски за выбранный период"}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={!active}
                  onClick={() => {
                    onChange({});
                    setOpen(false);
                  }}
                >
                  <X data-icon="inline-start" />
                  Все время
                </Button>
              </div>
            }
          />
        </PopoverContent>
      </Popover>
      {active && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 rounded-full"
          aria-label="Сбросить период"
          onClick={() => onChange({})}
        >
          <X className="size-3.5" />
        </Button>
      )}
    </div>
  );
}
