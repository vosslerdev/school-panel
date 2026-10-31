"use client";

import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, "0"));

export function TimePicker({
  value,
  onChange,
  id,
  className,
}: {
  value: string;
  onChange: (time: string) => void;
  id?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hour = "09", minute = "00"] = value.split(":");
  const hoursListRef = useRef<HTMLDivElement>(null);
  const minutesListRef = useRef<HTMLDivElement>(null);
  const hourRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const minuteRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (!open) return;

    const centerOption = (list: HTMLDivElement | null, option: HTMLButtonElement | null | undefined) => {
      if (!list || !option) return;
      list.scrollTop = option.offsetTop - list.clientHeight / 2 + option.clientHeight / 2;
    };

    centerOption(hoursListRef.current, hourRefs.current[hour]);
    centerOption(minutesListRef.current, minuteRefs.current[minute]);
  }, [hour, minute, open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          id={id}
          variant="outline"
          className={`justify-start font-normal tabular-nums ${className ?? ""}`}
        >
          <span className={value ? "" : "text-muted-foreground"}>{value || "—:—"}</span>
          <Clock className="ml-auto text-muted-foreground" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-3">
        <div className="mb-3 flex items-center justify-between px-1">
          <span className="text-sm font-medium">Выберите время</span>
          <span className="text-sm tabular-nums text-muted-foreground">{hour}:{minute}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="mb-1 px-2 text-xs text-muted-foreground">Часы</div>
            <div ref={hoursListRef} className="relative h-56 overflow-y-auto rounded-lg border bg-muted/20 p-1">
              {HOURS.map((item) => (
                <Button
                  key={item}
                  ref={(node) => {
                    hourRefs.current[item] = node;
                  }}
                  type="button"
                  variant={item === hour ? "secondary" : "ghost"}
                  size="sm"
                  className="h-9 w-full rounded-md tabular-nums"
                  aria-pressed={item === hour}
                  onClick={() => onChange(`${item}:${minute}`)}
                >
                  {item}
                </Button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 px-2 text-xs text-muted-foreground">Минуты</div>
            <div ref={minutesListRef} className="relative h-56 overflow-y-auto rounded-lg border bg-muted/20 p-1">
              {MINUTES.map((item) => (
                <Button
                  key={item}
                  ref={(node) => {
                    minuteRefs.current[item] = node;
                  }}
                  type="button"
                  variant={item === minute ? "secondary" : "ghost"}
                  size="sm"
                  className="h-9 w-full rounded-md tabular-nums"
                  aria-pressed={item === minute}
                  onClick={() => onChange(`${hour}:${item}`)}
                >
                  {item}
                </Button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-3 flex justify-end border-t pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
            Готово
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
