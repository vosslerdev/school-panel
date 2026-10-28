"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarPlus, Trash2 } from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { DatePicker } from "@/components/DatePicker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import type { Option } from "@/lib/entities";
import type { PlannedClass } from "@/lib/planning-shared";

/** Страница «Планирование»: заметки преподавателя о парах, которые нужно
 *  добавить в календарь. Форма сверху — «предмет · группа, дата, время,
 *  аудитория»; пара создаётся сразу и появляется в календаре, отметки
 *  посещаемости ставятся там же. Список ниже — всё запланированное на
 *  будущее по дням, лишнее можно убрать. */
export function PlanningPanel({
  teacherId,
  canSwitchTeacher,
}: {
  teacherId: number;
  canSwitchTeacher: boolean;
}) {
  const [current, setCurrent] = useState(teacherId);
  const [teachers, setTeachers] = useState<Option[]>([]);
  const [subjects, setSubjects] = useState<{ id: number; label: string }[]>([]);
  const [items, setItems] = useState<PlannedClass[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<PlannedClass | null>(null);
  const [form, setForm] = useState({
    discipline_id: "",
    date: new Date().toISOString().slice(0, 10),
    time_start: "09:00",
    time_end: "10:30",
    room: "",
    teacher_id: "",
    substitution_reason: "",
  });
  // варианты для замены преподавателя пары (болезнь, отпуск и т.п.)
  const [pairTeachers, setPairTeachers] = useState<{ id: number; name: string }[]>([]);

  useEffect(() => {
    void tapi<{ items: { id: number; name: string }[] }>({ action: "teachers_options" }).then((r) => {
      if (r.data) setPairTeachers(r.data.items);
    });
  }, []);

  // Список преподавателей администратору — как в кабинете.
  useEffect(() => {
    if (!canSwitchTeacher) return;
    void fetch("/api/entities/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "options", ref: "teacher" }),
    })
      .then((r) => r.json())
      .then((r: ApiResponse<{ items: Option[] }>) => {
        if (r.data) setTeachers(r.data.items);
      });
  }, [canSwitchTeacher]);

  const load = useCallback(async (id: number) => {
    const res = await tapi<{ items: PlannedClass[] }>({ action: "plan_list", teacher_id: id });
    if (res.errors || !res.data) {
      toast({ message: "Не удалось загрузить план", state: "error", description: errText(res) });
      return;
    }
    setItems(res.data.items);
  }, []);

  // При смене преподавателя грузим и его предметы (для формы), и его список.
  useEffect(() => {
    setItems(null);
    void fetch("/api/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "subjects_manage", teacher_id: current }),
    })
      .then((r) => r.json())
      .then((r: ApiResponse<{ subjects: { name: string; groups: { id: number; group_name: string }[] }[] }>) => {
        const options = (r.data?.subjects ?? []).flatMap((s) =>
          s.groups.map((g) => ({ id: g.id, label: `${s.name} · ${g.group_name}` })),
        );
        setSubjects(options);
        setForm((f) => ({ ...f, discipline_id: options[0] ? String(options[0].id) : "" }));
      });
    void load(current);
  }, [current, load]);

  const submit = useCallback(async () => {
    setSaving(true);
    const res = await tapi({
      action: "class_create",
      teacher_id: current,
      discipline_id: Number(form.discipline_id),
      date: form.date,
      time_start: form.time_start,
      time_end: form.time_end,
      room: form.room,
      pair_teacher_id: form.teacher_id ? Number(form.teacher_id) : undefined,
      substitution_reason: form.substitution_reason || undefined,
    });
    setSaving(false);
    if (res.errors || !res.data) {
      toast({ message: "Не удалось добавить пару", state: "error", description: errText(res) });
      return;
    }
    toast({ message: "Пара добавлена в календарь", state: "success" });
    setForm((f) => ({ ...f, room: "" }));
    await load(current);
  }, [current, form, load]);

  const remove = useCallback(async () => {
    if (!removing) return;
    const res = await tapi({ action: "plan_delete", teacher_id: current, class_id: removing.id });
    if (res.errors || !res.data) {
      toast({ message: "Не удалось убрать пару", state: "error", description: errText(res) });
      return;
    }
    setRemoving(null);
    await load(current);
  }, [current, load, removing]);

  const days = useMemo(() => groupByDay(items ?? []), [items]);

  // «Человеческая» сводка формы и быстрые даты для чипов.
  const todayIso = localIso(new Date());
  const tomorrowIso = localIso(new Date(Date.now() + 86_400_000));
  const subjectLabel = subjects.find((s) => String(s.id) === form.discipline_id)?.label;
  const summary = subjectLabel
    ? `${subjectLabel} · ${dayLabel(form.date)}, ${form.time_start}–${form.time_end}` +
      (form.room ? `, ауд. ${form.room}` : "")
    : null;
  const lessonHours = [1, 2, 3] as const;
  const activeHours = minutesBetween(form.time_start, form.time_end);

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Планирование</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Выберите предмет и группу, укажите день и аудиторию — пара сразу появится
            в календаре. Отметки посещаемости ставятся там же.
          </p>
        </div>
        {canSwitchTeacher && teachers.length > 0 && (
          <Select
            value={String(current)}
            onValueChange={(value) => setCurrent(Number(value))}
          >
            <SelectTrigger className="w-full sm:w-64" aria-label="Преподаватель">
              <SelectValue placeholder="— выберите преподавателя —" />
            </SelectTrigger>
            <SelectContent>
              {teachers.map((t) => (
                <SelectItem key={t.id} value={String(t.id)}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </header>

      <Card>
        <CardContent className="grid gap-4 p-5">
          {/* Форма как диалог: «что и для кого» → «когда и где» → сводка обычным языком.
              Ряды на flex-wrap: на любой ширине поля переносятся на новую строку,
              а не налезают друг на друга, как в прежней 7-колоночной сетке. */}
          <div className="grid gap-4">
            <div className="flex items-center gap-2">
            <span className="flex size-5 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
              1
            </span>
            <span className="text-sm font-medium">Что и для кого</span>
          </div>
          <div
            className={`grid gap-3 min-[420px]:grid-cols-2 ${
              canSwitchTeacher
                ? "lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_minmax(0,1fr)]"
                : "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
            }`}
          >
            {canSwitchTeacher && teachers.length > 0 && (
              <div className="grid gap-1.5">
                <Label htmlFor="plan-owner">Преподаватель плана</Label>
                <Select value={String(current)} onValueChange={(value) => setCurrent(Number(value))}>
                  <SelectTrigger id="plan-owner" className="w-full rounded-full">
                    <SelectValue placeholder="— выберите преподавателя —" />
                  </SelectTrigger>
                  <SelectContent>
                    {teachers.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
              <div className="grid gap-1.5">
                <Label htmlFor="plan-subject">Предмет и группа</Label>
                <Select
                  value={form.discipline_id}
                  onValueChange={(value) => setForm((f) => ({ ...f, discipline_id: value }))}
                >
                  <SelectTrigger id="plan-subject" className="w-full rounded-full">
                    <SelectValue placeholder="— выберите пару «предмет · группа» —" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="plan-teacher">Преподаватель пары</Label>
                <Select
                  value={form.teacher_id || String(current)}
                  onValueChange={(v) => setForm((f) => ({ ...f, teacher_id: v === String(current) ? "" : v }))}
                >
                  <SelectTrigger id="plan-teacher" className="w-full rounded-full">
                    <SelectValue placeholder={pairTeachers.length ? "— выберите —" : "нет преподавателей"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={String(current)}>
                      {pairTeachers.find((t) => String(t.id) === String(current))?.name ?? `Преподаватель #${current}`}
                    </SelectItem>
                    {pairTeachers
                      .filter((t) => String(t.id) !== String(current))
                      .map((t) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          {t.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              {form.teacher_id && form.teacher_id !== String(current) && (
                <div className="col-span-full grid gap-1.5">
                  <Label htmlFor="plan-reason">
                    Причина замены <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="plan-reason"
                    value={form.substitution_reason}
                    maxLength={200}
                    placeholder="болезнь, отпуск и т.п. — обязательно"
                    onChange={(e) => setForm((f) => ({ ...f, substitution_reason: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && form.discipline_id && form.substitution_reason.trim()) void submit();
                    }}
                    className="rounded-full"
                  />
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
            <span className="flex size-5 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
              2
            </span>
            <span className="text-sm font-medium">Когда и где</span>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid w-full gap-1.5 min-[420px]:w-44">
              <Label htmlFor="plan-date">Дата</Label>
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={form.date === todayIso ? "secondary" : "outline"}
                  className="h-8 flex-1 rounded-full px-3"
                  aria-pressed={form.date === todayIso}
                  onClick={() => setForm((f) => ({ ...f, date: todayIso }))}
                >
                  Сегодня
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={form.date === tomorrowIso ? "secondary" : "outline"}
                  className="h-8 flex-1 rounded-full px-3"
                  aria-pressed={form.date === tomorrowIso}
                  onClick={() => setForm((f) => ({ ...f, date: tomorrowIso }))}
                >
                  Завтра
                </Button>
              </div>
              <DatePicker
                id="plan-date"
                value={form.date}
                onChange={(date) => setForm((f) => ({ ...f, date }))}
                className="rounded-full"
              />
            </div>
            <div className="grid w-full gap-1.5 min-[420px]:w-28">
              <Label htmlFor="plan-start">Начало</Label>
              <Input
                id="plan-start"
                type="time"
                step={300}
                value={form.time_start}
                onChange={(e) => setForm((f) => ({ ...f, time_start: e.target.value }))}
                className="rounded-full"
              />
            </div>
            <div className="grid w-full gap-1.5 min-[420px]:w-28">
              <Label htmlFor="plan-end">Конец</Label>
              <Input
                id="plan-end"
                type="time"
                step={300}
                value={form.time_end}
                onChange={(e) => setForm((f) => ({ ...f, time_end: e.target.value }))}
                className="rounded-full"
              />
            </div>
            <div className="grid gap-1.5">
              <span className="text-xs text-muted-foreground">Длительность</span>
              <div className="flex gap-1.5">
                {lessonHours.map((n) => (
                  <Button
                    key={n}
                    type="button"
                    size="sm"
                    variant={activeHours === n * 45 ? "secondary" : "outline"}
                    className="h-8 rounded-full px-3"
                    aria-pressed={activeHours === n * 45}
                    title={`Конец = начало + ${n * 45} минут`}
                    onClick={() => setForm((f) => ({ ...f, time_end: addMinutes(f.time_start, n * 45) }))}
                  >
                    {n} ак. ч
                  </Button>
                ))}
              </div>
            </div>
            <div className="grid w-full gap-1.5 min-[420px]:w-36">
              <Label htmlFor="plan-room">Аудитория</Label>
              <Input
                id="plan-room"
                value={form.room}
                maxLength={50}
                placeholder="необязательно"
                onChange={(e) => setForm((f) => ({ ...f, room: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && form.discipline_id) void submit();
                }}
                className="rounded-full"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3">
            <p className="min-w-0 flex-1 text-sm">
              {summary ? (
                <>
                  Готово к добавлению: <span className="font-medium">{summary}</span>
                </>
              ) : (
                <span className="text-muted-foreground">
                  Выберите предмет и группу — остальное подставится само.
                </span>
              )}
            </p>
            <Button
              className="h-9 rounded-full"
              onClick={() => void submit()}
              disabled={
                saving ||
                subjects.length === 0 ||
                form.discipline_id === "" ||
                !form.date ||
                (Boolean(form.teacher_id) &&
                  form.teacher_id !== String(current) &&
                  !form.substitution_reason.trim())
              }
            >
              {saving ? <Spinner data-icon="inline-start" /> : <CalendarPlus data-icon="inline-start" />}
              Добавить пару
            </Button>
          </div>
          </div>
          {subjects.length === 0 && (
            <p className="text-sm text-muted-foreground">
              У преподавателя нет предметов — сначала заведите их на странице «Предметы».
            </p>
          )}
        </CardContent>
      </Card>

      {items === null ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : days.length === 0 ? (
        <Empty className="rounded-2xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia className="rounded-2xl">
              <CalendarPlus className="size-7" />
            </EmptyMedia>
            <EmptyTitle>Пока ничего не запланировано</EmptyTitle>
            <EmptyDescription>
              Добавьте пару формой выше — она появится в календаре и в этом списке.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-3">
          {days.map((day) => (
            <Card key={day.date} className="py-0">
              <CardContent className="grid gap-1 p-3">
                <div className="flex items-baseline gap-2 px-2 pb-1 pt-1">
                  <span className="text-sm font-medium">{dayLabel(day.date)}</span>
                  {day.date === todayIso && <Badge>сегодня</Badge>}
                  {day.date === tomorrowIso && <Badge variant="secondary">завтра</Badge>}
                  <span className="text-xs text-muted-foreground">
                    {day.items.length} {plural(day.items.length, "пара", "пары", "пар")}
                  </span>
                </div>
                <ul className="grid">
                  {day.items.map((c) => (
                    <li
                      key={c.id}
                      className="group grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-2 py-1.5 hover:bg-muted/40"
                    >
                      <span className="tabular-nums text-sm text-muted-foreground">
                        {c.time_start}–{c.time_end}
                      </span>
                      <span className="truncate text-sm">
                        <span className="font-medium">{c.discipline.name}</span>
                        <span className="text-muted-foreground"> · {c.discipline.group.name}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        {c.room !== "" && <Badge variant="secondary">{c.room}</Badge>}
                        {c.marks > 0 && (
                          <Badge variant="outline" title="По паре есть отметки посещаемости">
                            отметки
                          </Badge>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={c.marks > 0}
                          title={
                            c.marks > 0
                              ? "По паре есть отметки посещаемости — удалить нельзя"
                              : "Убрать пару из расписания"
                          }
                          aria-label="Убрать пару"
                          onClick={() => setRemoving(c)}
                          className="size-8 text-muted-foreground opacity-60 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Убрать пару из расписания?</DialogTitle>
            <DialogDescription>
              {removing && (
                <>
                  {dayLabel(removing.date)}, {removing.time_start}–{removing.time_end} —{" "}
                  {removing.discipline.name} · {removing.discipline.group.name}. Отметок
                  посещаемости в ней ещё нет, поэтому пара удалится без потерь.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoving(null)}>
              Оставить
            </Button>
            <Button variant="destructive" onClick={() => void remove()}>
              Убрать
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface ApiResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

async function tapi<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  return fetch("/api/teacher", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).then((r) => r.json());
}

function errText(res: { errors?: { message: string }[] }): string {
  return (res.errors ?? []).map((e) => e.message).join("; ");
}

/** Группирует список по дате: пары одного дня идут подряд. */
// Локальная дата в ISO (YYYY-MM-DD) — без UTC-сдвига поздним вечером.
function localIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addMinutes(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function minutesBetween(from: string, to: string): number {
  const [fh, fm] = from.split(":").map(Number);
  const [th, tm] = to.split(":").map(Number);
  return th * 60 + tm - (fh * 60 + fm);
}

function groupByDay(items: PlannedClass[]): { date: string; items: PlannedClass[] }[] {
  const map = new Map<string, PlannedClass[]>();
  for (const c of items) {
    const list = map.get(c.date) ?? [];
    list.push(c);
    map.set(c.date, list);
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, list]) => ({ date, items: list }));
}

/** «понедельник, 19 октября» — дата из строки БД читаем как локальная. */
function dayLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}
