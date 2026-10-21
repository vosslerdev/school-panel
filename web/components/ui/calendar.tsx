"use client"

import * as React from "react"
import { DayPicker, type DayPickerProps } from "react-day-picker"
import { ru } from "date-fns/locale"

import { cn } from "cn"

import "react-day-picker/style.css"

// Кастомный календарь (react-day-picker) вместо стокового календаря браузера:
// русская локаль (неделя с понедельника), цвета — из темы приложения через
// CSS-переменные rdp. Поддерживает одиночные даты и диапазон (mode="range").
export function Calendar({ className, ...props }: DayPickerProps) {
  return (
    <DayPicker
      locale={ru}
      showOutsideDays
      className={cn(
        "rounded-xl [--rdp-accent-background-color:var(--accent)] [--rdp-accent-color:var(--primary)] [--rdp-range_middle-background-color:var(--accent)] [--rdp-range_middle-color:var(--foreground)] [--rdp-today-color:var(--primary)]",
        className,
      )}
      {...props}
    />
  )
}
