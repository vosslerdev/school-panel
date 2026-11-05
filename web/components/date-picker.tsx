"use client";

import * as React from "react";
import { isSameMonth } from "date-fns";

import { useToday } from "@/hooks/use-now";
import { Calendar } from "@/components/panelui/calendar";
import { SidebarGroup, SidebarGroupContent } from "@/components/ui/sidebar";

interface DatePickerProps {
  onDateSelect?: (date: Date) => void;
  currentDate?: Date;
  visibleDays?: Date[];
}

function getAnchorMonth(
  currentDate: Date | undefined,
  visibleDays: Date[] | undefined,
): Date | undefined {
  if (visibleDays && visibleDays.length > 0) {
    return visibleDays[visibleDays.length - 1];
  }
  return currentDate;
}

export function DatePicker({
  onDateSelect,
  currentDate,
  visibleDays,
}: DatePickerProps) {
  const today = useToday();
  const [displayedMonth, setDisplayedMonth] = React.useState<Date>(
    () => getAnchorMonth(currentDate, visibleDays) ?? today ?? new Date(),
  );

  React.useEffect(() => {
    const anchor = getAnchorMonth(currentDate, visibleDays);
    if (!anchor) return;
    setDisplayedMonth((prev) => (isSameMonth(prev, anchor) ? prev : anchor));
  }, [currentDate, visibleDays]);

  const isTodayMonth = today === null || isSameMonth(displayedMonth, today);
  const monthYearLabel = displayedMonth.toLocaleDateString("ru-RU", {
    month: "long",
    year: "numeric",
  });

  const goBackToToday = () => {
    if (!today) return;
    setDisplayedMonth(today);
    onDateSelect?.(today);
  };

  return (
    <SidebarGroup className="px-0">
      <SidebarGroupContent>
        {!isTodayMonth && (
          <button type="button" className="calcn-workspace__link" onClick={goBackToToday}>
            {monthYearLabel} · к сегодняшнему дню
          </button>
        )}
        <Calendar
          bordered={false}
          locale="ru-RU"
          weekStartsOn="auto"
          month={displayedMonth}
          onMonthChange={setDisplayedMonth}
          selected={today ?? undefined}
          selectOutsideDays
          onSelect={(date) => {
            if (date) onDateSelect?.(date);
          }}
          className="w-full gap-2 [--cal-caption:0.8125rem] [--cal-cell:1.75rem] [--cal-disc:1.6rem] [--cal-radius:0.375rem] [--cal-text:0.75rem]"
        />
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
