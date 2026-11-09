"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bell, BellOff, BellRing, CalendarClock, Check, Clock } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { useSoundCue } from "@/components/ui/sound";
import { toast } from "@/components/ui/toast";
import type { ReminderClass } from "@/lib/reminders";
import type { Role } from "@/lib/jwt";
import { useActiveTicketCount } from "@/hooks/use-active-ticket-count";

// Напоминания о паре: колокольчик в шапке панели показывает ближайшие занятия,
// счётчик - сколько из них начинается скоро. Фоновых задач у системы нет,
// поэтому напоминание приходит, пока панель открыта: список обновляется раз в
// минуту. Если пользователь разрешил уведомления браузера, дополнительно
// приходит системное уведомление, когда пара близко (порог - SOON_MIN).
//
// ЧасЫ считаются по часам браузера: дата и время приходят с сервера «как есть».

/** Через сколько минут пара считается «скоро». */
const SOON_MIN = 60;
/** Системное уведомление - когда осталось не больше этого. */
const NOTIFY_MIN = 15;
/** Как долго показываем ближайшие занятия. */
const HORIZON_HOURS = 24;
const POLL_MS = 60_000;

interface Soon {
  id: number;
  minutes: number;
  title: string;
  body: string;
}

function minutesUntil(date: string, time: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return Math.round((new Date(y, m - 1, d, hh, mm, 0, 0).getTime() - Date.now()) / 60000);
}

function humanMinutes(minutes: number): string {
  if (minutes <= 0) return "началась";
  if (minutes < 60) return `через ${minutes} мин`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `через ${hours} ч ${rest} мин` : `через ${hours} ч`;
}

function isToday(date: string): boolean {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return date === today;
}

export function ReminderBell({ role }: { role: Role }) {
  const activeTickets = useActiveTicketCount(role === "ADMIN" || role === "DEAN_ADMIN");
  const [items, setItems] = useState<ReminderClass[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const cue = useSoundCue();
  const notified = useRef<Set<number>>(new Set());
  const greeted = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reminders" }),
      });
      const payload = (await res.json()) as { data?: { items: ReminderClass[] } };
      if (!payload.data) {
        setFailed(true);
        return;
      }
      setFailed(false);
      setItems(payload.data.items);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    refreshIfVisible();
    const timer = window.setInterval(refreshIfVisible, POLL_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [load]);

  useEffect(() => {
    setPermission(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, []);

  const soon: Soon[] = useMemo(() => {
    if (!items) return [];
    return items
      .map((c) => {
        const minutes = minutesUntil(c.date, c.time_start);
        return {
          id: c.id,
          minutes,
          title: `${c.discipline.name} · ${c.discipline.group.name}`,
          body: `${c.time_start.slice(0, 5)}-${c.time_end.slice(0, 5)}${c.room ? `, ауд. ${c.room}` : ""}`,
        };
      })
      .filter((c) => c.minutes <= HORIZON_HOURS * 60 && c.minutes > -60)
      .sort((a, b) => a.minutes - b.minutes);
  }, [items]);

  const startingSoon = soon.filter((c) => c.minutes >= 0 && c.minutes <= SOON_MIN).length;

  // Звук и системное уведомление - один раз на каждую пару, когда она входит
  // в окно NOTIFY_MIN. Повторно тот же урок не пиликает после перезагрузки:
  // множество живёт в пределах одной вкладки.
  useEffect(() => {
    for (const item of soon) {
      if (item.minutes < 0 || item.minutes > NOTIFY_MIN) continue;
      if (notified.current.has(item.id)) continue;
      notified.current.add(item.id);
      cue("notification");
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification("Скоро пара", { body: `${item.title} - ${item.body}` });
      }
    }
    if (!greeted.current && soon.length > 0) greeted.current = true;
  }, [soon, cue]);

  const askPermission = () => {
    if (typeof Notification === "undefined") {
      toast({ message: "Браузер не поддерживает уведомления", state: "warning" });
      return;
    }
    void Notification.requestPermission().then((result) => {
      setPermission(result);
      toast({
        message: result === "granted" ? "Уведомления включены" : "Уведомления не разрешены",
        state: result === "granted" ? "success" : "warning",
      });
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={[
            startingSoon > 0 ? `Скоро ${startingSoon} ${plural(startingSoon, "пара", "пары", "пар")}` : "",
            activeTickets > 0 ? `активных обращений: ${activeTickets}` : "",
          ].filter(Boolean).join(", ") || "Уведомления"}
        >
          {items === null && !failed ? <Spinner /> : <Bell className="size-4" />}
          {activeTickets > 0 && (
            <span className="absolute top-0 right-0 size-2 rounded-full bg-destructive" aria-hidden />
          )}
          {startingSoon > 0 && (
            <Badge className={`absolute -top-1 ${activeTickets > 0 ? "-left-1" : "-right-1"} h-4 min-w-4 px-1 text-[10px] leading-none`}>
              {startingSoon}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center gap-2">
          <CalendarClock className="size-3.5" />
          Ближайшие пары
        </DropdownMenuLabel>

        {soon.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">
            {failed
              ? "Не удалось загрузить расписание"
              : items === null
                ? "Загружаем расписание…"
                : `В ближайшие ${HORIZON_HOURS} часов занятий нет`}
          </p>
        ) : (
          <div className="max-h-80 overflow-y-auto">
            {soon.map((item) => {
              const raw = items?.find((c) => c.id === item.id);
              const done = raw && raw.total > 0 && raw.marked >= raw.total;
              return (
                <DropdownMenuItem key={item.id} asChild className="flex-col items-start gap-0.5 py-2">
                  <Link href="/absences" className="flex w-full flex-col gap-0.5">
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{item.title}</span>
                      <span
                        className={`shrink-0 text-xs ${item.minutes >= 0 && item.minutes <= SOON_MIN ? "font-medium text-primary" : "text-muted-foreground"}`}
                      >
                        {humanMinutes(item.minutes)}
                      </span>
                    </span>
                    <span className="flex w-full items-center gap-2 text-xs text-muted-foreground">
                      <span>
                        {isToday(raw?.date ?? "") ? "сегодня" : raw?.date} · {item.body}
                      </span>
                      {done && <Check className="size-3" />}
                    </span>
                  </Link>
                </DropdownMenuItem>
              );
            })}
          </div>
        )}

        {(role === "ADMIN" || role === "DEAN_ADMIN") && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="flex items-center gap-2">
              <BellRing className="size-3.5" />
              Обращения
              {activeTickets > 0 && <span className="ml-auto size-2 rounded-full bg-destructive" aria-hidden />}
            </DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link href="/alerts">
                {activeTickets > 0 ? `Активных обращений: ${activeTickets}` : "Активных обращений нет"}
              </Link>
            </DropdownMenuItem>
          </>
        )}

        {permission !== "granted" && permission !== "unsupported" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={askPermission} className="gap-2">
              <BellOff className="size-3.5" />
              Включить уведомления браузера
            </DropdownMenuItem>
          </>
        )}
        {permission === "granted" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled className="gap-2 text-muted-foreground">
              <Clock className="size-3.5" />
              Уведомления браузера включены
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}