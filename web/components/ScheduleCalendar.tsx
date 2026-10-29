"use client";

// Календарь расписания на Schedule-X (бесплатный): недельная и дневная сетка.
// Время пар синхронизировано с расписанием: дата + время начала/конца из БД
// становятся временем события в часовом поясе пользователя, событие открывается
// на своём дне и часе. Текущее время подсвечивает индикатор «сейчас».

import "temporal-polyfill/global";
import type { Temporal } from "temporal-polyfill";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ScheduleXCalendar, useCalendarApp } from "@schedule-x/react";
import { createViewDay, createViewWeek } from "@schedule-x/calendar";
import { translations } from "@schedule-x/translations";
import "@schedule-x/theme-default/dist/index.css";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { TeacherPicker } from "@/components/TeacherPicker";

interface ClassItem {
  id: number;
  date: string;
  time_start: string;
  time_end: string;
  room: string;
  kind: string | null;
  teacher_id: number | null;
  substitution_reason: string | null;
  discipline: {
    id: number;
    name: string;
    teacher_id: number;
    teacher_assignments: { teacher_id: number }[];
    group: { id: number; name: string };
  };
}

interface RosterData {
  class: ClassItem;
  class_ids: number[];
  group_count: number;
  students: { id: number; name: string; class_id: number }[];
  statuses: { student_id: number; class_id: number; present: boolean; late_minutes: number | null }[];
}

/** Куча пар на одном слоте (одна пара для нескольких групп) — вообще одно событие. */
interface SlotBundle {
  ids: number[];
  date: string;
  time_start: string;
  time_end: string;
  room: string;
  discName: string;
  groups: string[];
}

interface SxEvent {
  id: string;
  title: string;
  start: Temporal.ZonedDateTime;
  end: Temporal.ZonedDateTime;
  calendarId: string;
  _options?: { disableDND: boolean; disableResize: boolean };
}

const LATE_OPTIONS = [5, 10, 15, 20, 30, 45];

const browserTz = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

const TemporalApi = globalThis as unknown as { Temporal: typeof Temporal };

// Строки расписания → события: дата и часы пары лягут на сетку ровно туда,
// где пара есть, а индикатор «сейчас» живёт в том же времени.
const toEventTime = (date: string, time: string): Temporal.ZonedDateTime =>
  TemporalApi.Temporal.ZonedDateTime.from(`${date}T${time.slice(0, 5)}:00[${browserTz()}]`);

const sxEvent = (b: SlotBundle): SxEvent => ({
  id: b.ids.join("-"),
  title:
    b.groups.length === 1
      ? `${b.discName} · ${b.groups[0]} · ауд. ${b.room}`
      : `${b.discName} · ${b.groups.length} групп · ауд. ${b.room}`,
  start: toEventTime(b.date, b.time_start),
  end: toEventTime(b.date, b.time_end),
  calendarId: "pair",
  _options: { disableDND: true, disableResize: true },
});

const groupBundles = (classItems: ClassItem[]): SlotBundle[] => {
  const slots = new Map<string, SlotBundle>();
  for (const c of classItems) {
    const key = `${c.date}|${c.time_start}|${c.time_end}`;
    const slot = slots.get(key);
    if (slot) {
      slot.ids.push(c.id);
      if (!slot.groups.includes(c.discipline.group.name)) slot.groups.push(c.discipline.group.name);
    } else {
      slots.set(key, {
        ids: [c.id],
        date: c.date,
        time_start: c.time_start,
        time_end: c.time_end,
        room: c.room,
        discName: c.discipline.name,
        groups: [c.discipline.group.name],
      });
    }
  }
  return [...slots.values()];
};

export function ScheduleCalendar({ teacherId, canPick = false }: { teacherId: number; canPick?: boolean }) {
  const [picked, setPicked] = useState(0);
  const active = canPick ? picked : teacherId;

  if (canPick && !active) {
    return (
      <div className="grid gap-4">
        <h2 className="text-base font-semibold">Календарь расписания</h2>
        <TeacherPicker value={0} onChange={setPicked} />
        <p className="text-sm text-muted-foreground">
          Выберите преподавателя, чтобы открыть его расписание и журнал посещаемости.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {canPick && <TeacherPicker value={active} onChange={setPicked} />}
      {/* key пересоздаёт календарь при смене преподавателя: события и журнал
          не должны оставаться от предыдущего выбора. */}
      <ScheduleCalendarBody key={active} teacherId={active} />
    </div>
  );
}

function ScheduleCalendarBody({ teacherId }: { teacherId: number }) {
  const [classItems, setClassItems] = useState<ClassItem[] | null>(null);

  const load = useCallback(() => {
    void fetch("/api/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "schedule", teacher_id: teacherId }),
    })
      .then((r) => r.json())
      .then(
        (res: {
          errors?: { message: string }[];
          data?: { items: ClassItem[]; group_sizes: Record<number, number> };
        }) => {
          if (res.errors) {
            toast({ message: res.errors.map((e) => e.message).join("; "), state: "error" });
          }
          setClassItems(res.data?.items ?? []);
        },
      );
  }, [teacherId]);

  useEffect(() => {
    load();
  }, [load]);

  if (classItems === null) {
    return (
      <div className="grid gap-4">
        <h2 className="text-base font-semibold">Календарь расписания</h2>
        <div className="rounded-xl border border-border bg-background p-3">
          <Skeleton className="h-[34rem] w-full rounded-xl" />
        </div>
      </div>
    );
  }

  return <ScheduleCalendarLoaded teacherId={teacherId} classItems={classItems} reload={load} />;
}

function ScheduleCalendarLoaded({
  teacherId,
  classItems,
  reload,
}: {
  teacherId: number;
  classItems: ClassItem[];
  reload: () => void;
}) {
  const [roster, setRoster] = useState<RosterData | null>(null);
  const [marks, setMarks] = useState<Record<number, boolean>>({});
  const [lateFor, setLateFor] = useState<Record<number, number | null>>({});
  const [lateOpen, setLateOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  // недельная сетка Schedule-X не рассчитана на телефон: на узких экранах
  // показываем компактный список пар по дням
  const [compactMode, setCompactMode] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setCompactMode(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const [disciplines, setDisciplines] = useState<{ id: number; label: string; teacher_ids: number[] }[]>([]);
  const [form, setForm] = useState({ discipline_id: "", date: new Date().toISOString().slice(0, 10), time_start: "09:00", time_end: "10:30", room: "", pair_teacher_id: "", substitution_reason: "" });
  // преподаватели для замены (болезнь, отпуск и т.п.) и диалог редактирования пары
  const [pairTeachers, setPairTeachers] = useState<{ id: number; name: string }[]>([]);
  const [edit, setEdit] = useState<null | {
    classId: number;
    disciplineLabel: string;
    disciplineTeacherId: number;
    disciplineTeacherIds: number[];
    date: string;
    time_start: string;
    time_end: string;
    room: string;
    pair_teacher_id: string;
    substitution_reason: string;
    substitution_reason_db: string | null;
  }>(null);
  const [editBusy, setEditBusy] = useState(false);
  const createTeacherIds = disciplines.find((d) => d.id === Number(form.discipline_id))?.teacher_ids ?? [];
  const createRequiresReason = Boolean(form.pair_teacher_id) && !createTeacherIds.includes(Number(form.pair_teacher_id));
  const editRequiresReason = edit
    ? !edit.disciplineTeacherIds.includes(Number(edit.pair_teacher_id))
    : false;

  useEffect(() => {
    void fetch("/api/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "teachers_options" }),
    })
      .then((r) => r.json())
      .then((res: { data?: { items: { id: number; name: string }[] } }) => {
        if (res.data) setPairTeachers(res.data.items);
      });
  }, []);

  // Варианты «предмет · группа» — те же дисциплины, что на странице «Предметы».
  useEffect(() => {
    void fetch("/api/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "subjects_manage", teacher_id: teacherId }),
    })
      .then((r) => r.json())
      .then((res: { data?: { subjects: { name: string; groups: { id: number; group_name: string; teacher_ids: number[] }[] }[] } }) => {
        if (res.data)
          setDisciplines(
            res.data.subjects.flatMap((s) =>
              s.groups.map((g) => ({ id: g.id, label: `${s.name} · ${g.group_name}`, teacher_ids: g.teacher_ids })),
            ),
          );
      });
  }, [teacherId]);

  /** Пары, сгруппированные по дням, — для компактного списка на телефоне. */
  const compactDays = useMemo(() => {
    const map = new Map<string, ClassItem[]>();
    for (const c of classItems) {
      const list = map.get(c.date) ?? [];
      list.push(c);
      map.set(c.date, list);
    }
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, items]) => ({ date, items }));
  }, [classItems]);

  /** «ср, 23 октября» — дата из строки БД читаем как локальная. */
  function dayLabelShort(date: string): string {
    const [y, m, d] = date.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("ru-RU", {
      weekday: "short",
      day: "numeric",
      month: "long",
    });
  }

  const createClass = async () => {
    setBusy(true);
    const res = await fetch("/api/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "class_create",
        teacher_id: teacherId,
        discipline_id: Number(form.discipline_id),
        date: form.date,
        time_start: form.time_start,
        time_end: form.time_end,
        room: form.room,
        pair_teacher_id: form.pair_teacher_id ? Number(form.pair_teacher_id) : undefined,
        substitution_reason: form.substitution_reason || undefined,
      }),
    }).then((r) => r.json());
    setBusy(false);
    const payload = res as { errors?: { message: string }[]; data?: { ok: boolean } };
    if (payload.errors || !payload.data) {
      toast({ message: "Не удалось создать пару", state: "error", description: (payload.errors ?? []).map((e) => e.message).join("; ") });
      return;
    }
    setCreateOpen(false);
    toast({ message: "Пара добавлена в расписание", state: "success" });
    reload();
  };

  const saveEdit = async () => {
    if (!edit) return;
    setEditBusy(true);
    const res = await fetch("/api/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "class_update",
        teacher_id: teacherId,
        class_id: edit.classId,
        date: edit.date,
        time_start: edit.time_start,
        time_end: edit.time_end,
        room: edit.room,
        pair_teacher_id: Number(edit.pair_teacher_id),
        substitution_reason: edit.substitution_reason || undefined,
      }),
    }).then((r) => r.json());
    setEditBusy(false);
    const payload = res as { errors?: { message: string }[]; data?: { ok: boolean } };
    if (payload.errors || !payload.data) {
      toast({ message: "Не удалось изменить пару", state: "error", description: (payload.errors ?? []).map((e) => e.message).join("; ") });
      return;
    }
    setEdit(null);
    setRoster(null);
    toast({ message: "Пара изменена", state: "success" });
    reload();
  };

  // Пока данные загружаются, календарь не создаётся: события попадают в конфиг
  // при создании и гарантированно рендерятся сразу.
  const openClass = useCallback(
    async (classIds: number[]) => {
      setBusy(true);
      try {
        const res = await fetch("/api/teacher", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            classIds.length > 1
              ? { action: "roster_multi", teacher_id: teacherId, class_ids: classIds }
              : { action: "roster", teacher_id: teacherId, class_id: classIds[0] },
          ),
        }).then((r) => r.json());
        const payload = res as { errors?: { message: string }[]; data?: RosterData };
        if (payload.errors || !payload.data) {
          toast({ message: "Не удалось открыть занятие", state: "error", description: (payload.errors ?? []).map((e) => e.message).join("; ") });
          return;
        }
        setRoster(payload.data);
        setMarks(
          Object.fromEntries(
            payload.data.statuses.map((s) => [s.student_id, s.present]),
          ),
        );
        setLateFor(
          Object.fromEntries(
            payload.data.statuses.map((s) => [s.student_id, s.late_minutes]),
          ),
        );
      } finally {
        setBusy(false);
      }
    },
    [teacherId],
  );

  const mark = useCallback(
    async (studentId: number, kind: "present" | "absent" | "late", minutes?: number) => {
      if (!roster) return;
      // Отметка пишется в пару, где учится студент (слот может объединять группы).
      const classId = roster.students.find((st) => st.id === studentId)?.class_id ?? roster.class.id;
      const prev = marks[studentId] ?? false;
      setMarks((p) => ({ ...p, [studentId]: kind !== "absent" }));
      if (kind === "late") setLateFor((p) => ({ ...p, [studentId]: minutes ?? null }));
      if (kind === "present") setLateFor((p) => ({ ...p, [studentId]: null }));

      const res = await fetch("/api/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_presence",
          teacher_id: teacherId,
          class_id: classId,
          student_id: studentId,
          mark: kind,
          minutes: minutes ?? 0,
        }),
      }).then((r) => r.json());

      if (res.errors) {
        setMarks((p) => ({ ...p, [studentId]: prev }));
        if (kind === "late") setLateFor((p) => ({ ...p, [studentId]: null }));
        toast({ message: "Не удалось отметить", state: "error", description: res.errors.map((e: { message: string }) => e.message).join("; ") });
        return;
      }
      const label =
        kind === "absent"
          ? "Отмечен: не пришёл"
          : kind === "late"
            ? `Опоздал на ${minutes} мин`
            : "Присутствует";
      toast({ message: label, state: "success" });
    },
    [roster, marks, teacherId],
  );

  const calendar = useCalendarApp(
    useMemo(
      () => ({
        calendars: {
          pair: {
            colorName: "pair",
            lightColors: { main: "#1f6fc4", container: "#e3eefb", onContainer: "#0d3b66" },
            darkColors: { main: "#9cc7f0", container: "#1b3a5c", onContainer: "#dbeafe" },
          },
        },
        locale: "ru-RU",
        translations,
        timezone: browserTz(),
        views: [createViewWeek(), createViewDay()],
        // Синхронизировано с реальным временем: selectedDate — сегодня,
        // индикатор «сейчас» используется фактическое время и часовой пояс.
        dayBoundaries: { start: "08:00", end: "21:00" },
        weekOptions: { gridHeight: 900, eventWidth: 95 },
        events: groupBundles(classItems).map(sxEvent),
        callbacks: {
          onEventClick: (calendarEvent) => {
            void openClass(String(calendarEvent.id).split("-").map(Number));
          },
        },
      }),
      // конфиг создаётся один раз; события дальше обновляются через events.set
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [],
    ),
  );

  // Schedule-X не перечитывает конфиг: новые и изменённые пары попадают
  // в календарь только через events.set
  useEffect(() => {
    if (!calendar) return;
    calendar.events.set(groupBundles(classItems).map(sxEvent));
  }, [classItems, calendar]);

  const c = roster?.class;
  const ruDate = c ? `${c.date.slice(8, 10)}.${c.date.slice(5, 7)}` : "";

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Календарь расписания</h2>
          <p className="text-sm text-muted-foreground">
            Нажмите на пару, чтобы открыть список студентов и отметку посещаемости. Время в календаре
            совпадает с расписанием, линия «сейчас» — текущее время.
          </p>
        </div>
        <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
          + Добавить занятие
        </Button>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Новая пара</DialogTitle>
            <DialogDescription>Предмет с группой, дата, время и аудитория.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label>Предмет · группа</Label>
              <Select
                value={form.discipline_id || undefined}
                onValueChange={(v) => setForm((p) => ({ ...p, discipline_id: v }))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={disciplines.length ? "— выберите —" : "нет предметов"} />
                </SelectTrigger>
                <SelectContent>
                  {disciplines.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Преподаватель пары</Label>
              <Select
                value={form.pair_teacher_id || String(teacherId)}
                onValueChange={(v) => setForm((p) => ({ ...p, pair_teacher_id: v === String(teacherId) ? "" : v }))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={pairTeachers.length ? "— выберите —" : "нет преподавателей"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={String(teacherId)}>
                    {pairTeachers.find((t) => String(t.id) === String(teacherId))?.name ?? `Преподаватель #${teacherId}`}
                  </SelectItem>
                  {pairTeachers
                    .filter((t) => String(t.id) !== String(teacherId))
                    .map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            {createRequiresReason && (
              <div className="grid gap-1.5">
                <Label>
                  Причина замены <span className="text-destructive">*</span>
                </Label>
                <Input
                  value={form.substitution_reason}
                  maxLength={200}
                  placeholder="болезнь, отпуск и т.п. — обязательно"
                  onChange={(e) => setForm((p) => ({ ...p, substitution_reason: e.target.value }))}
                />
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label>Дата</Label>
                <Input type="date" value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} />
              </div>
              <div className="grid gap-1.5">
                <Label>Начало</Label>
                <Input type="time" value={form.time_start} onChange={(e) => setForm((p) => ({ ...p, time_start: e.target.value }))} />
              </div>
              <div className="grid gap-1.5">
                <Label>Конец</Label>
                <Input type="time" value={form.time_end} onChange={(e) => setForm((p) => ({ ...p, time_end: e.target.value }))} />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>Аудитория</Label>
              <Input placeholder="напр. 3-14" value={form.room} onChange={(e) => setForm((p) => ({ ...p, room: e.target.value }))} />
            </div>
            <Button
              type="button"
              className="w-fit"
              disabled={
                busy ||
                !form.discipline_id ||
                !form.date ||
                (createRequiresReason && !form.substitution_reason.trim())
              }
              onClick={() => void createClass()}
            >
              Добавить
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {compactMode ? (
        <div className="rounded-xl border border-border bg-background p-3">
          {compactDays.length === 0 ? (
            <div className="grid h-40 place-items-center text-sm text-muted-foreground">
              Пар в расписании нет
            </div>
          ) : (
            <div className="grid gap-3">
              {compactDays.map((day) => (
                <div key={day.date} className="grid gap-1.5">
                  <div className="text-sm font-medium">{dayLabelShort(day.date)}</div>
                  {day.items.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => void openClass([c.id])}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border/70 px-3 py-2 text-left transition-colors hover:bg-accent/40"
                    >
                      <span className="text-sm tabular-nums text-muted-foreground">
                        {c.time_start.slice(0, 5)}–{c.time_end.slice(0, 5)}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">
                        {c.discipline.name}
                        <span className="font-normal text-muted-foreground"> · {c.discipline.group.name}</span>
                      </span>
                      {c.room && <span className="text-xs text-muted-foreground">ауд. {c.room}</span>}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
      <div className="rounded-xl border border-border bg-background p-3">
        {classItems.length === 0 ? (
          <div className="grid h-72 place-items-center text-sm text-muted-foreground">
            Пар в расписании нет
          </div>
        ) : (
          <div
            className="h-[38rem] overflow-y-auto [&_.sx__calendar-wrapper]:h-full [&_.sx__calendar-wrapper]:w-full"
            onClick={(e) => {
              const el = (e.target as HTMLElement).closest(".sx__week-grid-event, .sx__event");
              if (!el) return;
              const id = (el as HTMLElement).getAttribute("data-id") ?? (el.querySelector("[data-id]") as HTMLElement | null)?.getAttribute("data-id");
              if (id) void openClass(id.split("-").map(Number));
            }}
          >
            <ScheduleXCalendar calendarApp={calendar} />
          </div>
        )}
      </div>
      )}

      <Dialog open={edit !== null} onOpenChange={(open) => !open && setEdit(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Изменить пару</DialogTitle>
            <DialogDescription>
              {edit?.disciplineLabel} — дата, время, аудитория и преподаватель. Замена преподавателя
              требует указания причины (болезнь, отпуск и т.п.).
            </DialogDescription>
          </DialogHeader>
          {edit && (
            <div className="grid gap-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="grid gap-1.5">
                  <Label>Дата</Label>
                  <Input
                    type="date"
                    value={edit.date}
                    onChange={(e) => setEdit((p) => (p ? { ...p, date: e.target.value } : p))}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>Начало</Label>
                  <Input
                    type="time"
                    value={edit.time_start}
                    onChange={(e) => setEdit((p) => (p ? { ...p, time_start: e.target.value } : p))}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>Конец</Label>
                  <Input
                    type="time"
                    value={edit.time_end}
                    onChange={(e) => setEdit((p) => (p ? { ...p, time_end: e.target.value } : p))}
                  />
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label>Аудитория</Label>
                <Input
                  value={edit.room}
                  onChange={(e) => setEdit((p) => (p ? { ...p, room: e.target.value } : p))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Преподаватель пары</Label>
                <Select
                  value={edit.pair_teacher_id}
                  onValueChange={(v) =>
                    setEdit((p) =>
                      p
                        ? {
                            ...p,
                            pair_teacher_id: v,
                            substitution_reason:
                              p.disciplineTeacherIds.includes(Number(v)) ? "" : p.substitution_reason || "",
                          }
                        : p
                    )
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {pairTeachers.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.name}
                        {t.id === edit.disciplineTeacherId ? " (основной)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {editRequiresReason && (
                <div className="grid gap-1.5">
                  <Label>
                    Причина замены <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    value={edit.substitution_reason}
                    maxLength={200}
                    placeholder="болезнь, отпуск и т.п. — обязательно"
                    onChange={(e) => setEdit((p) => (p ? { ...p, substitution_reason: e.target.value } : p))}
                  />
                </div>
              )}
              <Button
                type="button"
                className="w-fit"
                disabled={
                  editBusy ||
                  !edit.date ||
                  (editRequiresReason && !edit.substitution_reason.trim())
                }
                onClick={() => void saveEdit()}
              >
                {editBusy ? "Сохраняем…" : "Сохранить"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={roster !== null} onOpenChange={(open) => !open && setRoster(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{c ? c.discipline.name : "…"}</DialogTitle>
            <DialogDescription>
              {c && (
                <>
                  Группа {c.discipline.group.name} · {ruDate} · {c.time_start.slice(0, 5)}–
                  {c.time_end.slice(0, 5)} · аудитория {c.room}
                  {c.kind && <> · {c.kind}</>}
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {c && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary">
              {roster.students.length} студентов{roster.group_count > 1 ? ` · ${roster.group_count} групп` : ""}
            </Badge>
              <span>Отметьте каждого: был, опоздал или не пришёл</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="no-print ml-auto"
                onClick={() =>
                  setEdit({
                    classId: c.id,
                    disciplineLabel: c.discipline.name,
                    disciplineTeacherId: Number(c.discipline.teacher_id),
                    disciplineTeacherIds: [...new Set([
                      Number(c.discipline.teacher_id),
                      ...c.discipline.teacher_assignments.map((a) => a.teacher_id),
                    ])],
                    date: c.date,
                    time_start: c.time_start.slice(0, 5),
                    time_end: c.time_end.slice(0, 5),
                    room: c.room ?? "",
                    pair_teacher_id: String(c.teacher_id ?? c.discipline.teacher_id),
                    substitution_reason: c.substitution_reason ?? "",
                    substitution_reason_db: c.substitution_reason,
                  })
                }
              >
                Изменить пару
              </Button>
            </div>
          )}

          <div className="grid max-h-[50vh] gap-2 overflow-y-auto pr-1">
            {(roster?.students ?? []).map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{s.name}</div>
                  {marks[s.id] === true && Number(lateFor[s.id]) > 0 && (
                    <div className="text-xs text-amber-600">опоздал на {lateFor[s.id]} мин</div>
                  )}
                  {marks[s.id] === true && !(Number(lateFor[s.id]) > 0) && (
                    <div className="text-[11px] text-emerald-600">присутствует</div>
                  )}
                  {marks[s.id] === false && <div className="text-[11px] text-red-600">не пришёл</div>}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={marks[s.id] === true ? "default" : "outline"}
                    disabled={busy}
                    onClick={() => void mark(s.id, "present")}
                  >
                    Пришёл
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={marks[s.id] === true && Number(lateFor[s.id]) > 0 ? "default" : "outline"}
                    disabled={busy}
                    onClick={() => setLateOpen(s.id)}
                  >
                    Опоздал
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={marks[s.id] === false ? "destructive" : "outline"}
                    disabled={busy}
                    onClick={() => void mark(s.id, "absent")}
                  >
                    Не пришёл
                  </Button>
                </div>
              </div>
            ))}
            {roster && roster.students.length === 0 && (
              <div className="py-4 text-center text-sm text-muted-foreground">В группе нет студентов</div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={lateOpen !== null} onOpenChange={(open) => !open && setLateOpen(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Отметить опоздание</DialogTitle>
            <DialogDescription>Студент присутствует с задержкой на N минут.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2">
            {LATE_OPTIONS.map((m) => (
              <Button
                key={m}
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => lateOpen !== null && void mark(lateOpen, "late", m)}
              >
                на {m} мин
              </Button>
            ))}
          </div>
          <Button type="button" variant="ghost" className="w-fit" onClick={() => setLateOpen(null)}>
            Отмена
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
