"use client";

import { useState } from "react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

/** Поле даты с кастомным календарём (react-day-picker) вместо стокового
 *  календаря браузера. Значение — строка YYYY-MM-DD, как у input type=date. */
export function DatePicker({
  value,
  onChange,
  id,
  className,
}: {
  value: string;
  onChange: (iso: string) => void;
  id?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const date = value ? new Date(`${value}T12:00:00`) : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          id={id}
          variant="outline"
          className={`justify-start font-normal ${className ?? ""}`}
        >
          <span className={`truncate ${date ? "" : "text-muted-foreground"}`}>
            {date ? format(date, "d MMMM yyyy", { locale: ru }) : "Выберите дату"}
          </span>
          <CalendarIcon className="ml-auto text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-3">
        <Calendar
          mode="single"
          selected={date}
          defaultMonth={date}
          onSelect={(d) => {
            if (d) onChange(format(d, "yyyy-MM-dd"));
            setOpen(false);
          }}
          footer={
            <div className="mt-2 flex justify-end border-t pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  onChange(format(new Date(), "yyyy-MM-dd"));
                  setOpen(false);
                }}
              >
                Сегодня
              </Button>
            </div>
          }
        />
      </PopoverContent>
    </Popover>
  );
}
