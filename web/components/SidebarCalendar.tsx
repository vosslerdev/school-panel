"use client";

import { useState } from "react";
import { CalendarCheck, RotateCcw } from "lucide-react";

import { Calendar } from "@/components/panelui/calendar";
import { Button } from "@/components/ui/button";
import { SidebarSeparator, useSidebar } from "@/components/ui/sidebar";

// Мини-календарь panelui в футере сайдбара, над профилем (роли ADMIN и
// TEACHER): месяц всегда в шесть строк, «сегодня» обведено темой, повторный
// тап по выбранному дню снимает выбор. Сетка ужата через CSS-переменные
// компонента, панель он не рисует (bordered={false}) — сайдбар сам является
// поверхностью. Свёрнутому до иконок сайдбару сетка не помещается, поэтому
// модуль в этом режиме не рендерится.
export function SidebarCalendar() {
  const { state, isMobile } = useSidebar();
  const [day, setDay] = useState<Date>();

  if (state === "collapsed" && !isMobile) return null;

  return (
    <div className="px-2 pb-2" data-sidebar="calendar">
      <Calendar
        bordered={false}
        locale="ru-RU"
        weekStartsOn="auto"
        selected={day}
        onSelect={setDay}
        className="gap-2 [--cal-caption:0.8125rem] [--cal-cell:1.75rem] [--cal-disc:1.6rem] [--cal-radius:0.375rem] [--cal-text:0.75rem]"
      />
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <CalendarCheck className="size-3.5 shrink-0" />
          <span className="truncate">
            {day
              ? day.toLocaleDateString("ru-RU", { day: "numeric", month: "long", weekday: "long" })
              : "День не выбран"}
          </span>
        </span>
        <Button variant="ghost" size="xs" onClick={() => setDay(new Date())}>
          <RotateCcw />
          Сегодня
        </Button>
      </div>
      <SidebarSeparator className="mx-0 mt-2" />
    </div>
  );
}
