"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  LayoutGrid,
  List,
  Search,
  Phone,
  Sparkles,
  UserPlus,
  UserX,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PersonChip, PersonMonogram, plural } from "@/components/people-primitives";
import { PrintButton } from "@/components/PrintButton";
import { DateRangePicker, type AbsencesRangeValue } from "@/components/DateRangePicker";
import { ReportButtons } from "@/components/ReportButtons";
import { TeacherPicker } from "@/components/TeacherPicker";
import { Option } from "@/lib/entities";

interface GqlError {
  message: string;
}

async function tapi<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch("/api/teacher", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

async function eapi<T>(entity: string, payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch(`/api/entities/${entity}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

interface ApiResponse<T> {
  data?: T;
  errors?: GqlError[];
}

interface ClassItem {
  id: number;
  date: string;
  time_start: string;
  time_end: string;
  room: string;
  discipline: { id: number; name: string; group: { id: number; name: string } };
}

interface RosterData {
  class: ClassItem;
  students: { id: number; name: string }[];
  statuses: { student_id: number; present: boolean; late_minutes: number | null }[];
}

interface GroupsOverview {
  groups: { id: number; name: string; year: number; students: { id: number; name: string }[] }[];
  absences: Record<number, number>;
}

/** Строка сводки «предмет — группа — всего пропусков» (P2.2). */
interface AbsenceSummaryRow {
  discipline: string;
  group_id: number;
  group: string;
  absences: number;
}

/** Дата формирования отчёта для шапки на бумаге: «15 октября 2026». */
function todayRu(): string {
  const now = new Date();
  const months = [
    "января", "февраля", "марта", "апреля", "мая", "июня",
    "июля", "августа", "сентября", "октября", "ноября", "декабря",
  ];
  return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
}

function fmtDate(d: string): string {
  return new Date(d + "T00:00:00").toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "short",
    weekday: "short",
  });
}

type SectionKey = "schedule" | "absences" | "subjects" | "students";

const SECTIONS: { key: SectionKey; label: string; icon: LucideIcon }[] = [
  { key: "schedule", label: "Расписание", icon: CalendarDays },
  { key: "absences", label: "Пропуски", icon: UserX },
  { key: "subjects", label: "Предметы", icon: BookOpen },
  { key: "students", label: "Студенты", icon: Users },
];

export function TeacherWorkspace({ teacherId: ownId, canPick = false }: { teacherId: number; canPick?: boolean }) {
  const [teachers, setTeachers] = useState<Option[]>([]);
  const [teacherId, setTeacherId] = useState(ownId ? String(ownId) : "");
  const [active, setActive] = useState<SectionKey>("schedule");

  // Список преподавателей доступен только администратору: он открывает кабинет
  // другого преподавателя для проверки. Преподаватель видит только себя.
  useEffect(() => {
    if (!canPick) return;
    void eapi<{ items: Option[] }>("teacher", { action: "options", ref: "teacher" }).then((r) => {
      if (r.data) setTeachers(r.data.items);
    });
  }, [canPick]);

  return (
    <section className="grid gap-5">
      <div>
        <h1 className="text-xl font-semibold">Кабинет преподавателя</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Расписание, предметы и студенты. Данные запрашиваются от вашей роли — преподавателю
          доступны только его собственные занятия и группы.
        </p>
      </div>

      {canPick && (
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="grid min-w-72 gap-1.5">
            <Label>Преподаватель</Label>
            <Select value={teacherId || undefined} onValueChange={setTeacherId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={teachers.length ? "— выберите —" : "нет преподавателей"} />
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
        </CardContent>
      </Card>
      )}

      {teacherId && (
        <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
          {/* Левая колонка-дашборд: все разделы кабинета кнопками */}
          <nav className="flex flex-col gap-1.5 self-start rounded-xl border border-border bg-background p-2">
            {SECTIONS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setActive(s.key)}
                className={
                  active === s.key
                    ? "flex items-center gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white"
                    : "flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                }
              >
                <s.icon className="size-4" />
                {s.label}
              </button>
            ))}
          </nav>

          <div className="min-w-0">
            {active === "schedule" && <ScheduleTab teacherId={Number(teacherId)} />}
            {active === "absences" && <AbsencesTab teacherId={Number(teacherId)} />}
            {active === "students" && <StudentsTab />}
          </div>
        </div>
      )}
    </section>
  );
}

// ---------- Расписание ----------

export function ScheduleTab({ teacherId }: { teacherId: number }) {
  const [items, setItems] = useState<ClassItem[] | null>(null);
  const [search, setSearch] = useState("");
  const [applied, setApplied] = useState("");
  const [roster, setRoster] = useState<RosterData | null>(null);
  const [marks, setMarks] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [lateFor, setLateFor] = useState<Record<number, number | null>>({});
  const [lateOpen, setLateOpen] = useState<number | null>(null);

  const load = useCallback(async () => {
    setItems(null);
    const res = await tapi<{ items: ClassItem[] }>({ action: "schedule", teacher_id: teacherId });
    setItems(res.errors ? [] : res.data!.items);
    if (res.errors) toast({ message: res.errors.map((e) => e.message).join("; "), state: "error" });
  }, [teacherId]);

  useEffect(() => {
    void load();
  }, [load]);

  const openRoster = async (classId: number) => {
    setBusy(true);
    const res = await tapi<RosterData>({
      action: "roster",
      teacher_id: teacherId,
      class_id: classId,
    });
    setBusy(false);
    if (res.errors || !res.data) {
      toast({ message: "Не удалось открыть занятие", state: "error", description: res.errors?.map((e) => e.message).join("; ") });
      return;
    }
    setRoster(res.data);
    setMarks(Object.fromEntries(res.data.statuses.map((s) => [s.student_id, s.present])));
    setLateFor(Object.fromEntries(res.data.statuses.map((s) => [s.student_id, s.late_minutes])));
  };

  const markPresence = async (studentId: number, mark: "present" | "absent") => {
    if (!roster) return;
    const prev = marks[studentId] ?? false;
    setMarks((p) => ({ ...p, [studentId]: mark !== "absent" }));
    setLateFor((p) => ({ ...p, [studentId]: mark === "present" ? null : p[studentId] }));
    const res = await tapi({
      action: "set_presence",
      teacher_id: teacherId,
      class_id: roster.class.id,
      student_id: studentId,
      mark,
    });
    if (res.errors) {
      setMarks((p) => ({ ...p, [studentId]: prev }));
      setLateFor((p) => ({ ...p, [studentId]: null }));
      toast({ message: "Не удалось отметить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    toast({ message: mark === "absent" ? "Отмечен: не пришёл" : "Отмечен: присутствует", state: "success" });
  };

  // Опоздание: был, но с задержкой N минут.
  const markLate = async (studentId: number, minutes: number) => {
    if (!roster) return;
    const prev = marks[studentId] ?? false;
    setMarks((p) => ({ ...p, [studentId]: true }));
    setLateFor((p) => ({ ...p, [studentId]: minutes }));
    setLateOpen(null);
    const res = await tapi({
      action: "set_presence",
      teacher_id: teacherId,
      class_id: roster.class.id,
      student_id: studentId,
      mark: "late",
      minutes,
    });
    if (res.errors) {
      setMarks((p) => ({ ...p, [studentId]: prev }));
      setLateFor((p) => ({ ...p, [studentId]: null }));
      toast({ message: "Не удалось отметить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    toast({ message: `Отмечен: опоздал на ${minutes} мин`, state: "success" });
  };

  const filtered = (items ?? []).filter(
    (c) =>
      !applied ||
      c.discipline.name.toLowerCase().includes(applied.toLowerCase()) ||
      c.discipline.group.name.toLowerCase().includes(applied.toLowerCase()) ||
      c.room.toLowerCase().includes(applied.toLowerCase()),
  );

  return (
    <div className="grid gap-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setApplied(search);
        }}
      >
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="w-64 pl-8"
            placeholder="Поиск: предмет, группа, аудитория…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button type="submit" variant="outline">
          Найти
        </Button>
      </form>

      <Card className="py-0">
        {items === null ? (
          <div className="grid gap-2 p-5">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-2/3" />
          </div>
        ) : filtered.length === 0 ? (
          <Empty className="border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Search />
              </EmptyMedia>
              <EmptyTitle>Занятий не найдено</EmptyTitle>
              <EmptyDescription>
                {applied
                  ? "Измените запрос поиска или очистите его"
                  : "У вас пока нет занятий в расписании"}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Дата</TableHead>
                <TableHead>Время</TableHead>
                <TableHead>Дисциплина</TableHead>
                <TableHead>Группа</TableHead>
                <TableHead>Аудитория</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="whitespace-nowrap">{fmtDate(c.date)}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {c.time_start.slice(0, 5)}–{c.time_end.slice(0, 5)}
                  </TableCell>
                  <TableCell className="font-medium">{c.discipline.name}</TableCell>
                  <TableCell>{c.discipline.group.name}</TableCell>
                  <TableCell>{c.room}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      type="button"
                      disabled={busy}
                      onClick={() => void openRoster(c.id)}
                    >
                      {busy ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <ClipboardCheck data-icon="inline-start" />
                      )}
                      Отметить
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog open={roster !== null} onOpenChange={(o) => !o && setRoster(null)}>
        <DialogContent className="max-w-lg">
          {roster && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {roster.class.discipline.name} — {fmtDate(roster.class.date)}
                </DialogTitle>
                <DialogDescription>
                  Группа {roster.class.discipline.group.name} · {roster.class.time_start.slice(0, 5)}–
                  {roster.class.time_end.slice(0, 5)} · аудитория {roster.class.room}
                </DialogDescription>
              </DialogHeader>

              {/* На бумаге: шапка журнала и место для подписи — на экране их нет */}
              <div className="print-only grid gap-1 text-sm">
                <div className="font-medium">Журнал посещаемости</div>
                <div>
                  Дисциплина: {roster.class.discipline.name} · группа {roster.class.discipline.group.name}
                </div>
                <div>
                  Дата: {fmtDate(roster.class.date)} · время {roster.class.time_start.slice(0, 5)}–
                  {roster.class.time_end.slice(0, 5)} · аудитория {roster.class.room}
                </div>
              </div>

              <div className="no-print flex justify-end">
                <PrintButton label="Печать журнала" />
              </div>

              <div className="print-area grid gap-2">
                {roster.students.length === 0 && (
                  <Empty className="border-0">
                    <EmptyHeader>
                      <EmptyTitle>В группе нет студентов</EmptyTitle>
                      <EmptyDescription>
                        Список группы заполните в разделе «Студенты»
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                )}
                {roster.students.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{s.name}</div>
                      {marks[s.id] === true && Number(lateFor[s.id]) > 0 && (
                        <div className="text-xs text-amber-600">опоздал на {lateFor[s.id]} мин</div>
                      )}
                      {marks[s.id] === true && !(Number(lateFor[s.id]) > 0) && (
                        <div className="text-[11px] text-emerald-600">присутствует</div>
                      )}
                      {marks[s.id] === false && (
                        <div className="text-[11px] text-red-600">не пришёл</div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={marks[s.id] === true ? "default" : "outline"}
                        disabled={busy}
                        data-sound="tick"
                        onClick={() => void markPresence(s.id, "present")}
                      >
                        Пришёл
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={marks[s.id] === true && lateFor[s.id] != null ? "default" : "outline"}
                        disabled={busy}
                        data-sound="warning"
                        onClick={() => setLateOpen(s.id)}
                      >
                        Опоздал
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={marks[s.id] === false ? "destructive" : "outline"}
                        disabled={busy}
                        data-sound="error"
                        onClick={() => void markPresence(s.id, "absent")}
                      >
                        Не пришёл
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <p className="print-only mt-4 text-sm">
                Преподаватель ______________________ / ______________________ / дата ______________
              </p>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Опоздание: сколько минут */}
      <Dialog open={lateOpen !== null} onOpenChange={(open) => !open && setLateOpen(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Отметить опоздание</DialogTitle>
            <DialogDescription>
              Студент отмечен присутствующим с задержкой на N минут.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2">
            {LATE_OPTIONS.map((m) => (
              <Button
                key={m}
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  if (lateOpen !== null) void markLate(lateOpen, m);
                }}
              >
                на {m} мин
              </Button>
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setLateOpen(null)}
          >
            Отмена
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const LATE_OPTIONS = [5, 10, 15, 20, 30, 45];

// ---------- Пропуски (P1 п.4): пришёл / опоздал на N мин / не пришёл ----------

export function AbsencesTab({ teacherId, canPick = false }: { teacherId: number; canPick?: boolean }) {
  const [picked, setPicked] = useState(0);
  const active = canPick ? picked : teacherId;

  if (canPick && !active) {
    return (
      <div className="grid gap-4">
        <header>
          <h2 className="text-xl font-semibold tracking-tight">Пропуски</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Отметки посещаемости по парам и сводка по предметам и группам.
          </p>
        </header>
        <TeacherPicker value={0} onChange={setPicked} />
        <p className="text-sm text-muted-foreground">
          Выберите преподавателя, чтобы открыть его занятия и отметить посещаемость.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {canPick && <TeacherPicker value={active} onChange={setPicked} />}
      <AbsencesTabBody key={active} teacherId={active} />
    </div>
  );
}

function AbsencesTabBody({ teacherId }: { teacherId: number }) {
  const [items, setItems] = useState<ClassItem[] | null>(null);
  const [classId, setClassId] = useState("");
  const [roster, setRoster] = useState<RosterData | null>(null);
  const [marks, setMarks] = useState<Record<number, boolean>>({});
  const [lateFor, setLateFor] = useState<Record<number, number | null>>({});
  const [lateOpen, setLateOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<AbsenceSummaryRow[] | null>(null);
  const [summaryGroup, setSummaryGroup] = useState("all");

  const loadSummary = useCallback(() => {
    void tapi<{ items: AbsenceSummaryRow[] }>({ action: "absences_summary" }).then((r) => {
      if (r.errors) toast({ message: r.errors.map((e) => e.message).join("; "), state: "error" });
      else if (r.data) setSummary(r.data.items);
    });
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const summaryGroups = [...new Map((summary ?? []).map((r) => [r.group_id, r.group])).entries()].sort(
    (a, b) => a[1].localeCompare(b[1]),
  );
  const summarySorted = (summary ?? [])
    .filter((r) => summaryGroup === "all" || String(r.group_id) === summaryGroup)
    .sort((a, b) => b.absences - a.absences || a.discipline.localeCompare(b.discipline));
  const summaryTotal = summarySorted.reduce((sum, r) => sum + r.absences, 0);

  useEffect(() => {
    setItems(null);
    setRoster(null);
    void tapi<{ items: ClassItem[]; group_sizes: Record<number, number> }>({
      action: "schedule",
      teacher_id: teacherId,
    }).then((r) => {
      const list = r.errors ? [] : r.data!.items;
      setItems(list);
      if (r.errors) toast({ message: r.errors.map((e) => e.message).join("; "), state: "error" });
    });
  }, [teacherId]);

  const openClass = async (id: string) => {
    setClassId(id);
    setRoster(null);
    setMarks({});
    setLateFor({});
    if (!id) return;
    setBusy(true);
    const res = await tapi<RosterData>({
      action: "roster",
      teacher_id: teacherId,
      class_id: Number(id),
    });
    setBusy(false);
    if (res.errors || !res.data) {
      toast({ message: "Не удалось открыть занятие", state: "error", description: res.errors?.map((e) => e.message).join("; ") });
      return;
    }
    setRoster(res.data);
    setMarks(Object.fromEntries(res.data.statuses.map((s) => [s.student_id, s.present])));
    setLateFor(Object.fromEntries(res.data.statuses.map((s) => [s.student_id, s.late_minutes])));
  };

  const markOnRoster = async (studentId: number, mark: "present" | "absent") => {
    if (!roster) return;
    const prev = marks[studentId] ?? false;
    setMarks((p) => ({ ...p, [studentId]: mark !== "absent" }));
    setLateFor((p) => ({ ...p, [studentId]: mark === "present" ? null : p[studentId] }));
    const res = await tapi({
      action: "set_presence",
      teacher_id: teacherId,
      class_id: roster.class.id,
      student_id: studentId,
      mark,
    });
    if (res.errors) {
      setMarks((p) => ({ ...p, [studentId]: prev }));
      toast({ message: "Не удалось отметить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    toast({ message: mark === "absent" ? "Отмечен: не пришёл" : "Отмечен: присутствует", state: "success" });
    loadSummary();
  };

  const markLate = async (studentId: number, minutes: number) => {
    if (!roster) return;
    const prev = marks[studentId] ?? false;
    setMarks((p) => ({ ...p, [studentId]: true }));
    setLateFor((p) => ({ ...p, [studentId]: minutes }));
    setLateOpen(null);
    const res = await tapi({
      action: "set_presence",
      teacher_id: teacherId,
      class_id: roster.class.id,
      student_id: studentId,
      mark: "late",
      minutes,
    });
    if (res.errors) {
      setMarks((p) => ({ ...p, [studentId]: prev }));
      setLateFor((p) => ({ ...p, [studentId]: null }));
      toast({ message: "Не удалось отметить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    toast({ message: `Отмечен: опоздал на ${minutes} мин`, state: "success" });
    loadSummary();
  };

  return (
    <div className="grid gap-4">
      <div>
        <h2 className="text-base font-semibold">Отметка посещаемости</h2>
        <p className="text-sm text-muted-foreground">
          Выберите пару из своего расписания и проставьте статусы студентам группы.
        </p>
      </div>

      <div className="grid gap-1.5">
        <Label>Пара</Label>
        <Select value={classId || undefined} onValueChange={(v) => void openClass(v)}>
          <SelectTrigger className="w-full max-w-md">
            <SelectValue placeholder={items?.length ? "— выберите пару —" : "нет пар в расписании"} />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {(items ?? []).map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                {fmtDate(c.date)} · {c.time_start.slice(0, 5)}–{c.time_end.slice(0, 5)} · {c.discipline.name} · группа {c.discipline.group.name} · ауд. {c.room}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {busy && <Skeleton className="h-16 w-full rounded-lg" />}

      {!busy && roster && (
        <Card className="py-0">
          <CardHeader className="border-b">
            <div>
              <CardTitle className="text-base">
                {roster.class.discipline.name} · группа {roster.class.discipline.group.name}
              </CardTitle>
              <CardDescription>
                {fmtDate(roster.class.date)} · {roster.class.time_start.slice(0, 5)}–
                {roster.class.time_end.slice(0, 5)} · аудитория {roster.class.room}
              </CardDescription>
            </div>
            <Badge variant="secondary">{roster.students.length} студентов</Badge>
          </CardHeader>
          <CardContent className="grid gap-2 pt-4">
            {roster.students.length === 0 && (
              <div className="py-4 text-center text-sm text-muted-foreground">В группе нет студентов</div>
            )}
            {roster.students.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{s.name}</div>
                  {marks[s.id] === true && Number(lateFor[s.id]) > 0 && (
                    <div className="text-xs text-amber-600">опоздал на {lateFor[s.id]} мин</div>
                  )}
                  {marks[s.id] === true && !(Number(lateFor[s.id]) > 0) && (
                    <div className="text-[11px] text-emerald-600">присутствует</div>
                  )}
                  {marks[s.id] === false && (
                    <div className="text-[11px] text-red-600">не пришёл</div>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={marks[s.id] === true ? "default" : "outline"}
                    disabled={busy}
                    data-sound="tick"
                    onClick={() => void markOnRoster(s.id, "present")}
                  >
                    Пришёл
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={marks[s.id] === true && Number(lateFor[s.id]) > 0 ? "default" : "outline"}
                    disabled={busy}
                    data-sound="warning"
                    onClick={() => setLateOpen(s.id)}
                  >
                    Опоздал
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={marks[s.id] === false ? "destructive" : "outline"}
                    disabled={busy}
                    data-sound="error"
                    onClick={() => void markOnRoster(s.id, "absent")}
                  >
                    Не пришёл
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div>
        <h2 className="text-base font-semibold">Пропуски по предметам и группам</h2>
        <p className="text-sm text-muted-foreground">
          Сумма по всем занятиям стенда; отчёт — только просмотр (P2.2).
        </p>
      </div>

      <Card className="py-0">
        <CardHeader className="border-b">
          <div>
            <CardTitle className="text-base">Сводка</CardTitle>
            <CardDescription>предмет · группа · всего пропусков</CardDescription>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <ReportButtons
              kind="summary"
              groupId={summaryGroup === "all" ? null : Number(summaryGroup)}
            />
            <PrintButton label="Печать" />
          </div>
          <div className="grid w-56 gap-1.5">
            <Label className="sr-only">Группа</Label>
            <Select value={summaryGroup} onValueChange={setSummaryGroup}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все группы</SelectItem>
                {summaryGroups.map(([id, name]) => (
                  <SelectItem key={id} value={String(id)}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        {/* На бумаге шапка свода: название, период отчёта и итог — на экране их нет */}
        <div className="print-only border-b px-4 py-3 text-sm">
          <div className="font-medium">Пропуски по предметам и группам</div>
          <div>
            {summaryGroup === "all" ? "Все группы" : summaryGroups.find(([id]) => String(id) === summaryGroup)?.[1]} ·
            сформировано {todayRu()} · всего пропусков {summaryTotal}
          </div>
        </div>

        <Table className="print-area">
          <TableHeader>
            <TableRow>
              <TableHead>Предмет</TableHead>
              <TableHead>Группа</TableHead>
              <TableHead className="w-32 text-right">Пропусков</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {summary === null ? (
              <TableRow>
                <TableCell colSpan={3}>
                  <Skeleton className="h-8 w-full" />
                </TableCell>
              </TableRow>
            ) : summarySorted.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="p-0">
                  <Empty className="border-0">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <ClipboardCheck />
                      </EmptyMedia>
                      <EmptyTitle>Пропусков нет</EmptyTitle>
                      <EmptyDescription>
                        Отметьте посещаемость на занятиях — сводка соберётся здесь
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </TableCell>
              </TableRow>
            ) : (
              summarySorted.map((r) => (
                <TableRow key={`${r.group_id}:${r.discipline}`}>
                  <TableCell className="font-medium">{r.discipline}</TableCell>
                  <TableCell>{r.group}</TableCell>
                  <TableCell className="text-right">
                    <Badge variant="destructive">{r.absences}</Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {summarySorted.length > 0 && (
          <p className="border-t px-4 py-2 text-sm font-medium">
            Итого пропусков: {summaryTotal}
          </p>
        )}
      </Card>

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
                onClick={() => lateOpen !== null && void markLate(lateOpen, m)}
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

// ---------- Студенты (отчёт, только просмотр — P2.2) ----------


interface StudentRow {
  id: number;
  name: string;
  group: string;
  absences: number;
}

interface AbsenceEntry {
  class_id: number;
  date: string;
  time_start: string;
  room: string;
  discipline_name: string;
  teacher_name: string | null;
}

interface AbsencesDetail {
  student: { id: number; name: string; group: { name: string } };
  absences: AbsenceEntry[];
}

function StudentStat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-card px-4 py-3">
      <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
      <div className="mt-1 text-2xl leading-none font-semibold tracking-tight">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
    </div>
  );
}

function StudentCard({ student, max, index, onOpen }: { student: StudentRow; max: number; index: number; onOpen: () => void }) {
  const share = max > 0 ? Math.round((student.absences / max) * 100) : 0;
  const hot = student.absences > 0;
  return (
    <Card
      style={{ animationDelay: `${Math.min(index, 11) * 40}ms` }}
      className="group animate-in fade-in slide-in-from-bottom-2 fill-mode-both motion-reduce:animate-none relative cursor-pointer overflow-hidden rounded-2xl border-border/70 transition-all duration-300 ease-out hover:-translate-y-1 hover:border-foreground/15 hover:shadow-[0_18px_40px_-24px_rgb(15_23_42/0.45)] motion-reduce:hover:translate-y-0"
      onClick={onOpen}
    >
      <div className="absolute inset-x-0 top-0 h-0.5 scale-x-0 bg-gradient-to-r from-sky-500 via-violet-500 to-emerald-500 transition-transform duration-300 group-hover:scale-x-100 motion-reduce:transition-none" />

      <CardContent className="relative grid gap-3 p-5">
        <div className="flex items-center gap-3">
          <PersonMonogram id={student.id} name={student.name} className="size-12 text-sm" />
          <div className="min-w-0">
            <div className="truncate text-[15px] leading-tight font-semibold tracking-tight">
              {student.name}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
              <Users className="size-3.5 shrink-0" />
              {student.group}
            </div>
          </div>
          <div className="ml-auto text-right">
            <div
              className={`text-2xl leading-none font-semibold tracking-tight ${
                hot ? "text-destructive" : "text-muted-foreground/60"
              }`}
            >
              {student.absences}
            </div>
            <div className="mt-1 text-[10px] tracking-wide text-muted-foreground uppercase">
              {plural(student.absences, "пропуск", "пропуска", "пропусков")}
            </div>
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${
              hot ? "bg-destructive/80" : "bg-muted-foreground/25"
            }`}
            style={{ width: `${Math.max(hot ? 6 : 0, share)}%` }}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function StudentLine({ student, max, index, onOpen }: { student: StudentRow; max: number; index: number; onOpen: () => void }) {
  const share = max > 0 ? Math.round((student.absences / max) * 100) : 0;
  return (
    <div
      style={{ animationDelay: `${Math.min(index, 11) * 28}ms` }}
      className="animate-in fade-in slide-in-from-bottom-1 fill-mode-both motion-reduce:animate-none flex cursor-pointer items-center gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3 transition-colors duration-200 hover:border-foreground/15 hover:bg-accent/30"
      onClick={onOpen}
    >
      <PersonMonogram id={student.id} name={student.name} className="size-9 text-xs" />
      <div className="min-w-[10rem] flex-1">
        <div className="truncate text-sm font-medium tracking-tight">{student.name}</div>
        <div className="truncate text-xs text-muted-foreground">{student.group}</div>
      </div>
      <div className="hidden h-1.5 w-40 overflow-hidden rounded-full bg-muted sm:block">
        <div
          className={`h-full rounded-full ${student.absences > 0 ? "bg-destructive/80" : "bg-muted-foreground/25"}`}
          style={{ width: `${Math.max(student.absences > 0 ? 6 : 0, share)}%` }}
        />
      </div>
      <Badge variant={student.absences > 0 ? "destructive" : "secondary"} className="w-14 justify-center">
        {student.absences}
      </Badge>
    </div>
  );
}

/** «Студенты»: плоский отчёт по всем академическим группам — студент, группа и
 *  суммарные пропуски. Только просмотр (P2.2). */
export function StudentsTab() {
  const [overview, setOverview] = useState<GroupsOverview | null>(null);
  const [search, setSearch] = useState("");
  const [absenceFilter, setAbsenceFilter] = useState<"all" | "with" | "none">("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [limit, setLimit] = useState(24);
  const [detail, setDetail] = useState<AbsencesDetail | null>(null);
  const [detailBusy, setDetailBusy] = useState(false);
  // период пропусков «с … по …»: фильтрует и страницу, и выгрузку
  const [range, setRange] = useState<AbsencesRangeValue>({});
  // по умолчанию выпущенные группы и студенты в архиве скрыты
  const [includeArchived, setIncludeArchived] = useState(false);

  useEffect(() => {
    setOverview(null);
    void tapi<GroupsOverview>({
      action: "groups_overview",
      date_from: range.from ?? null,
      date_to: range.to ?? null,
      include_archived: includeArchived,
    }).then((r) => {
      if (r.errors) toast({ message: r.errors.map((e) => e.message).join("; "), state: "error" });
      else if (r.data) setOverview(r.data);
    });
  }, [range.from, range.to, includeArchived]);

  // Детализация по студенту: все пропуски по всем предметам (P2.2) —
  // предмет, дата и время занятия, аудитория, преподаватель.
  const openStudent = async (s: StudentRow) => {
    setDetailBusy(true);
    setDetail({ student: { id: s.id, name: s.name, group: { name: s.group } }, absences: [] });
    const res = await tapi<AbsencesDetail>({ action: "student_absences", student_id: s.id });
    setDetailBusy(false);
    if (res.errors || !res.data) {
      setDetail(null);
      toast({ message: "Не удалось загрузить пропуски", state: "error", description: res.errors?.map((e) => e.message).join("; ") });
      return;
    }
    setDetail(res.data);
  };

  const all: StudentRow[] = (overview?.groups ?? []).flatMap((g) =>
    g.students.map((s) => ({
      id: s.id,
      name: s.name,
      group: g.name,
      absences: overview?.absences[s.id] ?? 0,
    })),
  );
  const withAbsences = all.filter((s) => s.absences > 0).length;
  const totalAbsences = all.reduce((sum, s) => sum + s.absences, 0);
  const top = all.reduce<StudentRow | null>(
    (best, s) => (!best || s.absences > best.absences ? s : best),
    null,
  );

  const students = all
    .filter((s) => (absenceFilter === "with" ? s.absences > 0 : absenceFilter === "none" ? s.absences === 0 : true))
    .filter((s) => !search || s.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.absences - a.absences || a.name.localeCompare(b.name));

  const maxAbsences = students.reduce((m, s) => Math.max(m, s.absences), 0);
  const visible = students.slice(0, limit);

  const filters: { value: "all" | "with" | "none"; label: string; count: number }[] = [
    { value: "all", label: "Все", count: all.length },
    { value: "with", label: "Есть пропуски", count: withAbsences },
    { value: "none", label: "Без пропусков", count: all.length - withAbsences },
  ];

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Студенты</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Все академические группы сразу: кто и сколько раз отсутствовал. Отчёт только для просмотра.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <DateRangePicker value={range} onChange={setRange} />
          <div className="flex flex-wrap items-center gap-1.5">
            <ReportButtons
              kind="students"
              onlyWithAbsences={absenceFilter === "with"}
              dateFrom={range.from}
              dateTo={range.to}
              includeArchived={includeArchived}
            />
            <PrintButton label="Печать ведомости" />
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по ФИО…"
              className="h-9 rounded-full bg-muted/40 pr-9 pl-9 transition-colors focus-visible:bg-background"
            />
            {search && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-1/2 right-1 size-7 -translate-y-1/2 rounded-full"
                onClick={() => setSearch("")}
                aria-label="Сбросить поиск"
              >
                <X className="size-3.5" />
              </Button>
            )}
          </div>

          <div className="hidden rounded-full border p-0.5 sm:flex">
            <Button
              type="button"
              size="icon"
              variant={view === "grid" ? "secondary" : "ghost"}
              className="size-7 rounded-full"
              aria-label="Плиткой"
              aria-pressed={view === "grid"}
              onClick={() => setView("grid")}
            >
              <LayoutGrid className="size-3.5" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant={view === "list" ? "secondary" : "ghost"}
              className="size-7 rounded-full"
              aria-label="Списком"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            >
              <List className="size-3.5" />
            </Button>
          </div>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <StudentStat
          label="Студентов"
          value={String(all.length)}
          hint={`${overview?.groups.length ?? 0} ${plural(overview?.groups.length ?? 0, "группа", "группы", "групп")}`}
        />
        <StudentStat
          label="С пропусками"
          value={`${Math.round((all.length ? withAbsences / all.length : 0) * 100)}%`}
          hint={`${withAbsences} из ${all.length} ${plural(all.length, "студента", "студентов", "студентов")}`}
        />
        <StudentStat
          label="Пропусков всего"
          value={String(totalAbsences)}
          hint={top ? `больше всего у ${top.name.toLowerCase()}` : "нет отметок «не пришёл»"}
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {filters.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setAbsenceFilter(f.value)}
            aria-current={absenceFilter === f.value ? "true" : undefined}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${
              absenceFilter === f.value
                ? "border-primary bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {f.label} · {f.count}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setIncludeArchived((v) => !v)}
          aria-pressed={includeArchived}
          className={`rounded-full border px-3 py-1 text-sm transition-colors ${
            includeArchived
              ? "border-foreground/30 bg-muted text-foreground"
              : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          {includeArchived ? "Включая выпущенные и архив" : "Только активные"}
        </button>
      </div>

      {/* На бумаге ведомость всегда таблицей — карточки на экране для этого не годятся */}
      <div className="print-only grid gap-1 border-b pb-2 text-sm">
        <div className="font-medium">
          {absenceFilter === "with" ? "Ведомость пропусков — только студенты с пропусками" : "Ведомость пропусков по всем группам"}
        </div>
        <div>
          Студентов: {all.length} · с пропусками: {withAbsences} · всего пропусков: {totalAbsences} ·
          сформировано {todayRu()}
          {range.from || range.to
            ? ` · период: с ${range.from ?? "начала"} по ${range.to ?? "сегодня"}`
            : ""}
          {includeArchived ? " · включая выпущенные группы и архив" : ""}
        </div>
      </div>

      <div className="print-area hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Студент</TableHead>
              <TableHead>Группа</TableHead>
              <TableHead className="text-right">Пропусков</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.map((s) => (
              <TableRow key={s.id}>
                <TableCell>{s.name}</TableCell>
                <TableCell>{s.group}</TableCell>
                <TableCell className="text-right">{s.absences}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {overview === null ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : students.length === 0 ? (
        <Empty className="rounded-2xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia className="rounded-2xl">
              <Search className="size-7" />
            </EmptyMedia>
            <EmptyTitle>Никого не нашлось</EmptyTitle>
            <EmptyDescription>Измените запрос или фильтр по пропускам</EmptyDescription>
          </EmptyHeader>
          {(search || absenceFilter !== "all") && (
            <div className="px-6 pb-6">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setAbsenceFilter("all");
                  setRange({});
                }}
              >
                Сбросить фильтры
              </Button>
            </div>
          )}
        </Empty>
      ) : view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((s, i) => (
            <StudentCard key={s.id} student={s} max={maxAbsences} index={i} onOpen={() => void openStudent(s)} />
          ))}
        </div>
      ) : (
        <div className="grid gap-2">
          {visible.map((s, i) => (
            <StudentLine key={s.id} student={s} max={maxAbsences} index={i} onOpen={() => void openStudent(s)} />
          ))}
        </div>
      )}

      {visible.length < students.length && (
        <div className="flex justify-center">
          <Button type="button" variant="outline" size="sm" onClick={() => setLimit((l) => l + 24)}>
            Показать ещё · осталось {students.length - visible.length}
          </Button>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Sparkles className="size-3.5" />
        Считаются отметки «не пришёл» по всем занятиям групп — это и есть суммарные пропуски. Клик по студенту — все его пропуски.
      </p>

      <Dialog open={detail !== null} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{detail?.student.name}</DialogTitle>
            <DialogDescription>
              {detail && (
                <>
                  Группа {detail.student.group.name} · пропусков по всем предметам: {detail.absences.length}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {detail && !detailBusy && (
            <div className="no-print flex flex-wrap justify-end gap-1.5">
              <ReportButtons kind="student" studentId={detail.student.id} />
              <PrintButton label="Печать" />
            </div>
          )}
          {detailBusy ? (
            <div className="grid gap-2">
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
            </div>
          ) : detail && detail.absences.length === 0 ? (
            <Empty className="rounded-2xl border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ClipboardCheck />
                </EmptyMedia>
                <EmptyTitle>Пропусков нет</EmptyTitle>
                <EmptyDescription>Студент был на всех отмеченных занятиях</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            detail && (
              <div className="print-area grid max-h-96 gap-2 overflow-y-auto pr-1">
                {detail.absences.map((a) => (
                  <div key={a.class_id} className="rounded-xl border border-border/70 p-3">
                    <div className="text-sm font-medium tracking-tight">{a.discipline_name}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        {fmtDate(a.date)} · {a.time_start.slice(0, 5)}
                      </span>
                      <span>ауд. {a.room || "—"}</span>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      Преподаватель: {a.teacher_name ?? "—"}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------- Кураторство: состав своей группы (решение владельца) ----------

interface CuratorGroup {
  id: number;
  name: string;
  status: "active" | "graduated";
  students: { id: number; name: string; phone: string; status: "active" | "archived" }[];
}

export function CuratorTab({ teacherId: ownId, canPick = false }: { teacherId: number; canPick?: boolean }) {
  const [teacherId, setTeacherId] = useState(ownId ? String(ownId) : "");
  const [teachers, setTeachers] = useState<Option[]>([]);
  const [groups, setGroups] = useState<CuratorGroup[] | null>(null);
  const [groupId, setGroupId] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id: number; name: string; phone: string } | null>(null);

  // Список преподавателей — только администратору: он смотрит кураторство
  // любого преподавателя, преподаватель видит только себя.
  useEffect(() => {
    if (!canPick) return;
    void eapi<{ items: Option[] }>("teacher", { action: "options", ref: "teacher" }).then((r) => {
      if (r.data) setTeachers(r.data.items);
    });
  }, [canPick]);

  const load = useCallback(() => {
    if (!teacherId) return;
    void tapi<{ items: CuratorGroup[] }>({ action: "curator_groups", teacher_id: Number(teacherId) }).then((r) => {
      if (r.errors) toast({ message: r.errors.map((e) => e.message).join("; "), state: "error" });
      else if (r.data) setGroups(r.data.items);
    });
  }, [teacherId]);

  useEffect(() => {
    setGroups(null);
    setGroupId("");
    load();
  }, [load]);

  const group = groups?.find((g) => String(g.id) === groupId) ?? groups?.[0];

  const addStudent = async () => {
    if (!group) return;
    setBusy(true);
    const res = await tapi({
      action: "curator_add_student",
      teacher_id: Number(teacherId),
      group_id: group.id,
      name,
    });
    setBusy(false);
    if (res.errors || !res.data) {
      toast({ message: "Не удалось добавить студента", state: "error", description: res.errors?.map((e) => e.message).join("; ") });
      return;
    }
    toast({ message: "Студент добавлен", state: "success" });
    setName("");
    load();
  };

  const saveEditing = async () => {
    if (!editing) return;
    setBusy(true);
    const res = await tapi({
      action: "curator_update_student",
      teacher_id: Number(teacherId),
      student_id: editing.id,
      name: editing.name,
      phone: editing.phone,
    });
    setBusy(false);
    if (res.errors) {
      toast({ message: "Не удалось сохранить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    setEditing(null);
    toast({ message: "Изменения сохранены", state: "success" });
    load();
  };

  const removeStudent = async (s: { id: number; name: string }) => {
    if (!window.confirm(`Удалить студента «${s.name}»?`)) return;
    const res = await tapi({ action: "curator_remove_student", teacher_id: Number(teacherId), student_id: s.id });
    if (res.errors) {
      toast({ message: "Не удалось удалить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    toast({ message: "Студент удалён", state: "success" });
    load();
  };

  // Архив вместо удаления: студент с отметками посещаемости остаётся в базе,
  // но исчезает из отчётов; «Вернуть» возвращает в активный состав.
  const toggleArchived = async (s: CuratorGroup["students"][number]) => {
    const archived = s.status === "archived";
    const res = await tapi({
      action: "curator_update_student",
      teacher_id: Number(teacherId),
      student_id: s.id,
      name: s.name,
      phone: s.phone ?? "",
      status: archived ? "active" : "archived",
    });
    if (res.errors) {
      toast({
        message: archived ? "Не удалось вернуть студента" : "Не удалось убрать в архив",
        state: "error",
        description: res.errors?.map((e) => e.message).join("; "),
      });
      return;
    }
    toast({ message: archived ? "Студент вернулся в состав" : "Студент перемещён в архив", state: "success" });
    load();
  };

  return (
    <div className="grid gap-5">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">Кураторство</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Состав групп, где преподаватель куратор. Куратора назначает администратор.
        </p>
      </header>

      {canPick && (
        <Card className="rounded-2xl border-border/70">
          <CardContent className="flex flex-wrap items-end gap-3 p-5">
            <div className="grid min-w-72 gap-1.5">
              <Label>Преподаватель</Label>
              <Select value={teacherId || undefined} onValueChange={setTeacherId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={teachers.length ? "— выберите —" : "нет преподавателей"} />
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
          </CardContent>
        </Card>
      )}

      {!teacherId && (
        <p className="text-sm text-muted-foreground">Выберите преподавателя, чтобы посмотреть его курируемые группы.</p>
      )}

      {teacherId && groups === null && <Skeleton className="h-24 w-full rounded-lg" />}

      {teacherId && groups !== null && groups.length === 0 && (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UserPlus />
            </EmptyMedia>
            <EmptyTitle>Курируемых групп нет</EmptyTitle>
            <EmptyDescription>
              Администратор назначит куратором группы — после этого здесь появится её состав
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {group && (
        <>
          {groups!.length > 1 && (
            <div className="grid gap-1.5 sm:w-72">
              <Label>Группа</Label>
              <Select value={group.id ? String(group.id) : undefined} onValueChange={setGroupId}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {groups!.map((g) => (
                    <SelectItem key={g.id} value={String(g.id)}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <Card className="rounded-2xl border-border/70">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <CardTitle className="text-base tracking-tight">Группа {group.name}</CardTitle>
                  <CardDescription>
                    {group.students.length}{" "}
                    {plural(group.students.length, "студент", "студента", "студентов")}
                    {group.students.filter((s) => s.phone).length > 0 &&
                      ` · с телефоном ${group.students.filter((s) => s.phone).length}`}
                  </CardDescription>
                </div>
                <PersonChip icon={Users}>
                  куратор ведёт состав
                </PersonChip>
              </div>
            </CardHeader>
            <CardContent className="grid gap-2">
              {group.students.length === 0 ? (
                <Empty className="rounded-2xl border border-dashed">
                  <EmptyHeader>
                    <EmptyMedia className="rounded-2xl">
                      <UserPlus className="size-7" />
                    </EmptyMedia>
                    <EmptyTitle>В группе пока нет студентов</EmptyTitle>
                    <EmptyDescription>Добавьте первого — форма ниже</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                group.students.map((s, i) => (
                  <div
                    key={s.id}
                    style={{ animationDelay: `${Math.min(i, 11) * 25}ms` }}
                    className="animate-in fade-in slide-in-from-bottom-1 fill-mode-both motion-reduce:animate-none group flex flex-wrap items-center gap-3 rounded-2xl border border-border/70 bg-card p-3 transition-colors duration-200 hover:border-foreground/15 hover:bg-accent/30"
                  >
                    <PersonMonogram id={s.id} name={s.name} className="size-10 text-xs" />
                    <div className="min-w-[10rem] flex-1">
                      <div className="truncate text-sm font-medium tracking-tight">{s.name}</div>
                      {s.phone ? (
                        <div className="mt-1">
                          <PersonChip icon={Phone} href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}>
                            {s.phone}
                          </PersonChip>
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground">телефон не указан</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {s.status === "archived" && (
                        <Badge variant="outline" title="Студент в архиве: скрыт из отчётов, отметки сохранены">
                          в архиве
                        </Badge>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-xs"
                        onClick={() => setEditing({ id: s.id, name: s.name, phone: s.phone ?? "" })}
                      >
                        Изменить
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-xs"
                        onClick={() => void toggleArchived(s)}
                      >
                        {s.status === "archived" ? "Вернуть" : "В архив"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive text-xs"
                        onClick={() => void removeStudent(s)}
                      >
                        Удалить
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-border/70">
            <CardHeader className="pb-3">
              <div>
                <CardTitle className="text-base tracking-tight">Добавить студента</CardTitle>
                <CardDescription>Студент — учебная запись профиля, без учётной записи и почты</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="grid gap-2">
              <div className="grid gap-1.5">
                <Label>ФИО</Label>
                <Input placeholder="Иванов Иван" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <Button type="button" className="w-fit" disabled={busy || !name.trim()} onClick={() => void addStudent()}>
                {busy && <Spinner />} Добавить
              </Button>
            </CardContent>
          </Card>
        </>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Изменить студента</DialogTitle>
            <DialogDescription>ФИО и телефон профиля студента.</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="grid gap-2">
              <div className="grid gap-1.5">
                <Label>ФИО</Label>
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </div>
              <div className="grid gap-1.5">
                <Label>Телефон</Label>
                <Input value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} />
              </div>
              <Button type="button" className="w-fit" disabled={busy || !editing.name.trim()} onClick={() => void saveEditing()}>
                {busy && <Spinner />} Сохранить
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
