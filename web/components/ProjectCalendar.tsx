"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { format, startOfWeek } from "date-fns";
import { ru } from "date-fns/locale";
import { DownloadIcon, UploadIcon } from "lucide-react";

import { Calendar } from "@/components/calendar";
import { useCalendar } from "@/components/calendar-provider";
import { Calendars, type CalendarAccount } from "@/components/calendars";
import { DatePicker } from "@/components/date-picker";
import { DatePicker as FormDatePicker } from "@/components/DatePicker";
import { TimePicker } from "@/components/TimePicker";
import type { DetailedCalendarEvent, NewEventRange } from "@/components/calendar-types";
import { getPeriodStart } from "@/lib/event-utils";
import { parseIcs, toIcs } from "@/lib/ics";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import type { Option } from "@/lib/entities";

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

interface ProjectEvent extends DetailedCalendarEvent {
  classIds: number[];
  room: string;
  kind: string | null;
  discipline: ClassItem["discipline"];
  groups: string[];
}

interface RosterData {
  class: ClassItem;
  class_ids: number[];
  group_count: number;
  students: { id: number; name: string; class_id: number }[];
  statuses: { student_id: number; class_id: number; present: boolean; late_minutes: number | null }[];
}

interface ApiResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

interface PairDraft {
  classId?: number;
  disciplineId: string;
  disciplineLabel: string;
  disciplineTeacherIds: number[];
  date: string;
  timeStart: string;
  timeEnd: string;
  room: string;
  pairTeacherId: string;
  substitutionReason: string;
}

const LATE_OPTIONS = [5, 10, 15, 20, 30, 45];
const SUBJECT_COLORS = ["blue", "green", "yellow", "purple", "orange", "red", "gray"] as const;

function subjectColorMap(events: ProjectEvent[]) {
  const subjects = [...new Set(events.map((event) => event.discipline.name))].sort((a, b) => a.localeCompare(b));
  return new Map(subjects.map((name, index) => [name, SUBJECT_COLORS[index % SUBJECT_COLORS.length]]));
}

function applySubjectColors(events: ProjectEvent[]): ProjectEvent[] {
  const colors = subjectColorMap(events);
  return events.map((event) => ({ ...event, color: colors.get(event.discipline.name) ?? "blue" }));
}

async function api<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch("/api/teacher", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

function localDate(value: string, time: string): Date {
  return new Date(`${value}T${time}`);
}

function toEvents(items: ClassItem[]): ProjectEvent[] {
  const slots = new Map<string, { item: ClassItem; classIds: number[]; groups: string[] }>();
  for (const item of items) {
    const key = [item.date, item.time_start, item.time_end, item.discipline.name, item.room].join("|");
    const slot = slots.get(key);
    if (slot) {
      slot.classIds.push(item.id);
      if (!slot.groups.includes(item.discipline.group.name)) slot.groups.push(item.discipline.group.name);
    } else {
      slots.set(key, { item, classIds: [item.id], groups: [item.discipline.group.name] });
    }
  }

  return applySubjectColors([...slots.values()].map(({ item, classIds, groups }) => ({
    id: classIds.join("-"),
    classIds,
    title: `${item.discipline.name} · ${groups.length === 1 ? groups[0] : `${groups.length} групп`} · ауд. ${item.room}`,
    start: localDate(item.date, item.time_start),
    end: localDate(item.date, item.time_end),
    color: "blue",
    room: item.room,
    kind: item.kind,
    discipline: item.discipline,
    groups,
  })));
}

function fromIcsEvent(event: DetailedCalendarEvent): ProjectEvent {
  return {
    ...event,
    classIds: [],
    room: event.location ?? "",
    kind: null,
    discipline: {
      id: 0,
      name: "Импорт ICS",
      teacher_id: 0,
      teacher_assignments: [],
      group: { id: 0, name: "ICS" },
    },
    groups: ["ICS"],
  };
}

function errorText(res: ApiResponse<unknown>): string {
  return res.errors?.map((error) => error.message).join("; ") ?? "Ошибка запроса";
}

export function ProjectCalendar({ teacherId, canPick = false }: { teacherId: number; canPick?: boolean }) {
  const [picked, setPicked] = useState(0);
  const [teachers, setTeachers] = useState<Option[]>([]);
  const active = canPick ? picked : teacherId;

  useEffect(() => {
    if (!canPick) return;
    void fetch("/api/entities/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "options", ref: "teacher" }),
    })
      .then((res) => res.json())
      .then((res: { data?: { items: Option[] } }) => {
        if (res.data) setTeachers(res.data.items);
      });
  }, [canPick]);

  const teacherPicker = canPick ? (
    <label className="grid gap-1.5 p-3">
      <span className="text-xs font-medium">Преподаватель</span>
      <select className="min-h-9 rounded-md border border-input bg-background px-3 text-sm" value={active || ""} onChange={(event) => setPicked(Number(event.target.value))}>
        <option value="" disabled>Выберите преподавателя</option>
        {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.label}</option>)}
      </select>
    </label>
  ) : null;

  return (
    <div className="-m-4 h-[calc(100svh-3.5rem)] min-h-[32rem] md:-m-6">
      {!active ? (
        <div className="m-auto grid w-full max-w-sm gap-3 p-6">
          {teacherPicker}
          <p className="text-sm text-muted-foreground">Выберите преподавателя, чтобы открыть его расписание.</p>
        </div>
      ) : (
        <ProjectCalendarBody key={active} teacherId={active} teacherPicker={teacherPicker} />
      )}
    </div>
  );
}

function ProjectCalendarBody({ teacherId, teacherPicker }: { teacherId: number; teacherPicker: React.ReactNode }) {
  const [events, setEvents] = useState<ProjectEvent[] | null>(null);
  const [calendarDate, setCalendarDate] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [disciplines, setDisciplines] = useState<{ id: number; label: string; teacherIds: number[] }[]>([]);
  const [pairTeachers, setPairTeachers] = useState<{ id: number; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState<PairDraft | null>(null);
  const itemsRef = useRef<ClassItem[]>([]);
  const eventsRef = useRef<ProjectEvent[]>([]);
  const previousEventsRef = useRef<ProjectEvent[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState("Можно перетащить .ics файл на календарь.");
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [hiddenSubjects, setHiddenSubjects] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState("");

  const setCalendarEvents = useCallback((next: ProjectEvent[]) => {
    eventsRef.current = next;
    setEvents(next);
  }, []);

  const calendarAccounts = useMemo<CalendarAccount[]>(() => {
    const colors = subjectColorMap(events ?? []);
    const subjects = [...colors.keys()];
    return [{
      email: "Рабочие календари",
      calendars: subjects.map((name) => ({ name, color: colors.get(name) ?? "blue", visible: !hiddenSubjects.has(name) })),
    }];
  }, [events, hiddenSubjects]);

  const filterVisible = useCallback((source: ProjectEvent[]) => {
    const needle = query.trim().toLocaleLowerCase("ru-RU");
    return source.filter((event) => {
      if (hiddenSubjects.has(event.discipline.name)) return false;
      return !needle || `${event.title} ${event.groups.join(" ")}`.toLocaleLowerCase("ru-RU").includes(needle);
    });
  }, [hiddenSubjects, query]);
  const visibleEvents = useMemo(() => filterVisible(events ?? []), [events, filterVisible]);

  const load = useCallback(async () => {
    const res = await api<{ items: ClassItem[] }>({ action: "schedule", teacher_id: teacherId });
    if (res.errors) {
      toast({ message: errorText(res), state: "error" });
      setCalendarEvents([]);
      return;
    }
    itemsRef.current = res.data?.items ?? [];
    setCalendarEvents(toEvents(itemsRef.current));
  }, [teacherId, setCalendarEvents]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void api<{ items: { id: number; name: string }[] }>({ action: "teachers_options" }).then((res) => {
      if (res.data) setPairTeachers(res.data.items);
    });
  }, []);

  useEffect(() => {
    void api<{ subjects: { name: string; groups: { id: number; group_name: string; teacher_ids: number[] }[] }[] }>({
      action: "subjects_manage",
      teacher_id: teacherId,
    }).then((res) => {
      if (!res.data) return;
      setDisciplines(res.data.subjects.flatMap((subject) =>
        subject.groups.map((group) => ({
          id: group.id,
          label: `${subject.name} · ${group.group_name}`,
          teacherIds: group.teacher_ids,
        })),
      ));
    });
  }, [teacherId]);

  const openCreate = useCallback((range: NewEventRange): ProjectEvent | null => {
    setDraft({
      disciplineId: "",
      disciplineLabel: "",
      disciplineTeacherIds: [],
      date: format(range.start, "yyyy-MM-dd"),
      timeStart: format(range.start, "HH:mm"),
      timeEnd: format(range.end, "HH:mm"),
      room: "",
      pairTeacherId: String(teacherId),
      substitutionReason: "",
    });
    setCreateOpen(true);
    return null;
  }, [teacherId]);

  const openCreateButton = useCallback(() => {
    const start = new Date();
    start.setMinutes(Math.ceil(start.getMinutes() / 30) * 30, 0, 0);
    const end = new Date(start.getTime() + 90 * 60_000);
    openCreate({ start, end });
  }, [openCreate]);

  const openEdit = useCallback((item: ClassItem) => {
    setDraft({
      classId: item.id,
      disciplineId: String(item.discipline.id),
      disciplineLabel: item.discipline.name,
      disciplineTeacherIds: [...new Set([
        Number(item.discipline.teacher_id),
        ...item.discipline.teacher_assignments.map((assignment) => assignment.teacher_id),
      ])],
      date: item.date,
      timeStart: item.time_start.slice(0, 5),
      timeEnd: item.time_end.slice(0, 5),
      room: item.room,
      pairTeacherId: String(item.teacher_id ?? item.discipline.teacher_id),
      substitutionReason: item.substitution_reason ?? "",
    });
  }, []);

  const saveDraft = async (value: PairDraft) => {
    setBusy(true);
    const creating = value.classId === undefined;
    const res = await api({
      action: creating ? "class_create" : "class_update",
      teacher_id: teacherId,
      class_id: value.classId,
      discipline_id: Number(value.disciplineId),
      date: value.date,
      time_start: value.timeStart,
      time_end: value.timeEnd,
      room: value.room,
      pair_teacher_id: Number(value.pairTeacherId),
      substitution_reason: value.substitutionReason || undefined,
    });
    setBusy(false);
    if (res.errors) {
      toast({ message: creating ? "Не удалось создать пару" : "Не удалось изменить пару", state: "error", description: errorText(res) });
      return;
    }
    setCreateOpen(false);
    setDraft(null);
    toast({ message: creating ? "Пара добавлена" : "Пара изменена", state: "success" });
    await load();
  };

  const updateMovedEvent = useCallback(async (event: ProjectEvent) => {
    setBusy(true);
    const results = await Promise.all(event.classIds.map((classId) => {
      const original = itemsRef.current.find((item) => item.id === classId);
      if (!original) return Promise.resolve({ errors: [{ message: "Пара не найдена" }] } as ApiResponse<unknown>);
      return api({
        action: "class_update",
        teacher_id: teacherId,
        class_id: classId,
        date: format(event.start, "yyyy-MM-dd"),
        time_start: format(event.start, "HH:mm"),
        time_end: format(event.end, "HH:mm"),
        room: event.room,
        pair_teacher_id: original.teacher_id ?? original.discipline.teacher_id,
        substitution_reason: original.substitution_reason ?? undefined,
      });
    }));
    setBusy(false);
    const failed = results.find((res) => res.errors);
    if (failed) {
      setCalendarEvents(previousEventsRef.current);
      toast({ message: "Не удалось перенести пару", state: "error", description: errorText(failed) });
      return;
    }
    toast({ message: "Время пары обновлено", state: "success" });
    await load();
  }, [teacherId, load, setCalendarEvents]);

  const importFile = useCallback(async (file: File) => {
    const imported = parseIcs(await file.text()).map(fromIcsEvent);
    if (imported.length === 0) {
      setImportStatus(`В ${file.name} событий не найдено.`);
      return;
    }
    const importedIds = new Set(imported.map((event) => event.id));
    setCalendarEvents(applySubjectColors([
      ...eventsRef.current.filter((event) => !importedIds.has(event.id)),
      ...imported,
    ]));
    const earliest = imported.reduce((first, event) => event.start < first.start ? event : first);
    setCalendarDate(startOfWeek(earliest.start, { weekStartsOn: 1 }));
    setImportStatus(`Импортировано событий: ${imported.length} · ${file.name}`);
  }, [setCalendarEvents]);

  const exportIcs = useCallback(() => {
    const ics = toIcs(eventsRef.current, { calendarName: "Расписание" });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "calendar.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }, []);

  const handleEventsChange = useCallback((next: ProjectEvent[]) => {
    previousEventsRef.current = eventsRef.current;
    const shownIds = new Set(filterVisible(eventsRef.current).map((event) => event.id));
    const preserved = eventsRef.current.filter((event) => !shownIds.has(event.id));
    setCalendarEvents([...next, ...preserved]);
  }, [filterVisible, setCalendarEvents]);

  const handleEventUpdate = useCallback((event: ProjectEvent) => {
    if (event.classIds.length > 0) void updateMovedEvent(event);
  }, [updateMovedEvent]);

  const toggleSubject = useCallback((name: string, visible: boolean) => {
    setHiddenSubjects((current) => {
      const next = new Set(current);
      if (visible) next.delete(name);
      else next.add(name);
      return next;
    });
  }, []);

  const renderEventDetails = useCallback(() => null, []);
  const openImport = useCallback(() => fileInputRef.current?.click(), []);

  return (
    <section
      className="relative flex h-full min-h-0 bg-background"
      onDragEnter={(event) => {
        if (event.dataTransfer.types.includes("Files")) setIsDraggingFile(true);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".ics,text/calendar"
        aria-label="Import .ics file"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importFile(file);
        }}
      />
      {events === null ? (
        <p className="m-auto text-sm text-muted-foreground">Загружаем расписание…</p>
      ) : (
        <Calendar<ProjectEvent>
          events={visibleEvents}
          date={calendarDate}
          onDateChange={setCalendarDate}
          onEventsChange={handleEventsChange}
          onEventUpdate={handleEventUpdate}
          createEvent={openCreate}
          renderEventDetails={renderEventDetails}
          showEventPopover={false}
          defaultView="week"
          weekStartsOn={1}
          hourCycle={24}
          dayStartHour={7}
          dayEndHour={22}
          snapMinutes={5}
          locale={ru}
          loading={busy}
          className="min-w-0 flex-1"
        >
          <CalendarRightWorkspace
            teacherId={teacherId}
            teacherPicker={teacherPicker}
            accounts={calendarAccounts}
            query={query}
            onQuery={setQuery}
            onToggleSubject={toggleSubject}
            onEdit={openEdit}
            onCreate={openCreateButton}
            onImport={openImport}
            onExport={exportIcs}
            importStatus={importStatus}
          />
        </Calendar>
      )}
      {isDraggingFile && (
        <div
          className="absolute inset-y-0 left-0 right-72 z-40 flex items-center justify-center bg-background/80 p-3 max-lg:right-0"
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsDraggingFile(false);
            const file = event.dataTransfer.files[0];
            if (file) void importFile(file);
          }}
        >
          <div className="pointer-events-none flex size-full items-center justify-center rounded-lg border-2 border-dashed border-primary/40 text-sm font-medium">
            Отпустите .ics файл для импорта
          </div>
        </div>
      )}
      {draft && (
        <PairDialog
          draft={draft}
          creating={createOpen}
          busy={busy}
          disciplines={disciplines}
          teachers={pairTeachers}
          currentTeacherId={teacherId}
          onClose={() => {
            setCreateOpen(false);
            setDraft(null);
          }}
          onSave={saveDraft}
        />
      )}
    </section>
  );
}

function CalendarRightWorkspace({
  teacherId,
  teacherPicker,
  accounts,
  query,
  onQuery,
  onToggleSubject,
  onEdit,
  onCreate,
  onImport,
  onExport,
  importStatus,
}: {
  teacherId: number;
  teacherPicker: React.ReactNode;
  accounts: CalendarAccount[];
  query: string;
  onQuery: (query: string) => void;
  onToggleSubject: (name: string, visible: boolean) => void;
  onEdit: (item: ClassItem) => void;
  onCreate: () => void;
  onImport: () => void;
  onExport: () => void;
  importStatus: string;
}) {
  const {
    view,
    currentDate,
    visibleDays,
    displayMonth,
    weekStartsOn,
    numberOfDays,
    selectedEvent,
    goToDate,
  } = useCalendar<ProjectEvent>();
  const [roster, setRoster] = useState<RosterData | null>(null);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [marks, setMarks] = useState<Record<number, boolean>>({});
  const [lateFor, setLateFor] = useState<Record<number, number | null>>({});
  const [lateOpen, setLateOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    if (!selectedEvent || selectedEvent.classIds.length === 0) {
      setRoster(null);
      setRosterLoading(false);
      return;
    }

    setRosterLoading(true);
    const classIds = selectedEvent.classIds;
    void api<RosterData>(
      classIds.length > 1
        ? { action: "roster_multi", teacher_id: teacherId, class_ids: classIds }
        : { action: "roster", teacher_id: teacherId, class_id: classIds[0] },
    ).then((res) => {
      if (!current) return;
      setRosterLoading(false);
      if (res.errors || !res.data) {
        toast({ message: "Не удалось открыть занятие", state: "error", description: errorText(res) });
        return;
      }
      setRoster(res.data);
      setMarks(Object.fromEntries(res.data.statuses.map((status) => [status.student_id, status.present])));
      setLateFor(Object.fromEntries(res.data.statuses.map((status) => [status.student_id, status.late_minutes])));
      setLateOpen(null);
    });
    return () => {
      current = false;
    };
  }, [selectedEvent, teacherId]);

  const mark = async (studentId: number, kind: "present" | "absent" | "late", minutes?: number) => {
    if (!roster) return;
    const classId = roster.students.find((student) => student.id === studentId)?.class_id ?? roster.class.id;
    const previousMark = marks[studentId];
    const previousLate = lateFor[studentId];
    setBusy(true);
    setMarks((current) => ({ ...current, [studentId]: kind !== "absent" }));
    if (kind === "late") setLateFor((current) => ({ ...current, [studentId]: minutes ?? null }));
    if (kind === "present") setLateFor((current) => ({ ...current, [studentId]: null }));
    setLateOpen(null);

    const res = await api({
      action: "set_presence",
      teacher_id: teacherId,
      class_id: classId,
      student_id: studentId,
      mark: kind,
      minutes: minutes ?? 0,
    });
    setBusy(false);
    if (res.errors) {
      setMarks((current) => ({ ...current, [studentId]: previousMark }));
      setLateFor((current) => ({ ...current, [studentId]: previousLate }));
      toast({ message: "Не удалось отметить", state: "error", description: errorText(res) });
      return;
    }
    toast({ message: kind === "absent" ? "Отмечено: не пришёл" : kind === "late" ? `Опоздание: ${minutes} мин` : "Отмечено: присутствует", state: "success" });
  };

  if (roster || rosterLoading) {
    return (
      <CalendarSidePanel
        roster={roster}
        loading={rosterLoading}
        marks={marks}
        lateFor={lateFor}
        lateOpen={lateOpen}
        busy={busy}
        onEdit={onEdit}
        onMark={mark}
        onLateOpen={setLateOpen}
      />
    );
  }

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col overflow-y-auto border-l bg-sidebar max-lg:hidden" aria-label="Рабочая область календаря">
      {teacherPicker}
      <DatePicker
        currentDate={view === "month" && displayMonth ? displayMonth : currentDate}
        visibleDays={visibleDays}
        onDateSelect={(date) => goToDate(getPeriodStart(date, view, weekStartsOn, numberOfDays))}
      />
      <div className="grid gap-2 border-t p-3">
        <div className="flex items-center justify-between gap-2">
          <Link href="/planning" className="flex min-h-8 flex-1 items-center rounded-md px-2 text-sm hover:bg-accent">Планирование</Link>
          <Button variant="secondary" size="sm" onClick={onCreate}>Добавить</Button>
        </div>
        <label className="flex rounded-md bg-muted px-2 py-1.5">
          <span className="sr-only">Найти пару</span>
          <input className="w-full min-w-0 bg-transparent text-xs outline-none" value={query} placeholder="Найти пару…" onChange={(event) => onQuery(event.target.value)} />
        </label>
      </div>
      <Calendars accounts={accounts} onVisibilityChange={onToggleSubject} />
      <div className="mt-auto grid gap-1 border-t p-3">
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" className="flex-1" onClick={onImport}><UploadIcon /> Import .ics</Button>
          <Button variant="ghost" size="sm" className="flex-1" onClick={onExport}><DownloadIcon /> Export .ics</Button>
        </div>
        <p role="status" className="truncate px-2 py-1 text-xs text-muted-foreground" title={importStatus}>{importStatus}</p>
        <Link href="/disciplines" className="flex min-h-8 items-center rounded-md px-2 text-sm hover:bg-accent">Управление предметами</Link>
        <Link href="/help" className="flex min-h-8 items-center rounded-md px-2 text-sm hover:bg-accent">Справка по календарю</Link>
      </div>
    </aside>
  );
}

function CalendarSidePanel({
  roster,
  loading,
  marks,
  lateFor,
  lateOpen,
  busy,
  onEdit,
  onMark,
  onLateOpen,
}: {
  roster: RosterData | null;
  loading: boolean;
  marks: Record<number, boolean>;
  lateFor: Record<number, number | null>;
  lateOpen: number | null;
  busy: boolean;
  onEdit: (item: ClassItem) => void;
  onMark: (studentId: number, kind: "present" | "absent" | "late", minutes?: number) => void;
  onLateOpen: (id: number | null) => void;
}) {
  const { clearSelection } = useCalendar();
  const item = roster?.class;

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col overflow-y-auto border-l bg-sidebar max-lg:fixed max-lg:top-14 max-lg:right-0 max-lg:bottom-0 max-lg:z-30 max-lg:h-auto max-lg:w-full" aria-label="Ведомость пары">
      <div className="flex justify-end border-b p-2">
        <Button variant="ghost" size="sm" onClick={clearSelection}>Закрыть</Button>
      </div>
      {loading && !roster ? (
        <p className="m-auto text-sm text-muted-foreground">Загружаем ведомость…</p>
      ) : roster && item ? (
        <>
          <div className="border-b p-4">
            <span className="text-xs uppercase tracking-wide text-muted-foreground">Ведомость</span>
            <h2 className="mt-1 font-semibold">{item.discipline.name}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {item.discipline.group.name} · {format(localDate(item.date, item.time_start), "d MMMM", { locale: ru })}<br />
              {item.time_start.slice(0, 5)}–{item.time_end.slice(0, 5)} · ауд. {item.room}{item.kind ? ` · ${item.kind}` : ""}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 border-b p-3">
            <span className="inline-flex rounded-full bg-secondary px-2.5 py-1 text-xs">
              {roster.students.length} студентов{roster.group_count > 1 ? ` · ${roster.group_count} групп` : ""}
            </span>
            <Button variant="outline" size="sm" onClick={() => onEdit(item)}>Изменить пару</Button>
          </div>
          <div className="px-4">
            {roster.students.length === 0 && <p className="py-8 text-sm text-muted-foreground">В этой группе пока нет студентов.</p>}
            {roster.students.map((student) => {
              const late = marks[student.id] === true && Number(lateFor[student.id]) > 0;
              const present = marks[student.id] === true;
              const absent = marks[student.id] === false;
              return (
                <article key={student.id} className="border-b py-3 last:border-0">
                  <div className="text-sm">
                    <h3>{student.name}</h3>
                    <p className={absent ? "text-red-600" : present ? "text-green-600" : "text-muted-foreground"}>
                      {late ? `Опоздал на ${lateFor[student.id]} мин` : present ? "Присутствует" : absent ? "Не пришёл" : "Отметка не проставлена"}
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Button variant={present && !late ? "default" : "outline"} size="sm" disabled={busy || loading} onClick={() => onMark(student.id, "present")}>Пришёл</Button>
                    <Button variant="outline" size="sm" className={late ? "border-yellow-200 bg-yellow-100 text-yellow-800" : ""} disabled={busy || loading} onClick={() => onLateOpen(lateOpen === student.id ? null : student.id)}>Опоздал</Button>
                    <Button variant="outline" size="sm" className={absent ? "border-red-200 bg-red-100 text-red-700" : ""} disabled={busy || loading} onClick={() => onMark(student.id, "absent")}>Не пришёл</Button>
                  </div>
                  {lateOpen === student.id && (
                    <div className="mt-3 grid gap-2 border-l pl-3">
                      <span className="text-xs text-muted-foreground">Минут опоздания</span>
                      <div className="flex flex-wrap gap-1.5">{LATE_OPTIONS.map((minutes) => <Button key={minutes} variant="outline" size="sm" disabled={busy || loading} onClick={() => onMark(student.id, "late", minutes)}>{minutes}</Button>)}</div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      ) : null}
    </aside>
  );
}

function PairDialog({
  draft,
  creating,
  busy,
  disciplines,
  teachers,
  currentTeacherId,
  onClose,
  onSave,
}: {
  draft: PairDraft;
  creating: boolean;
  busy: boolean;
  disciplines: { id: number; label: string; teacherIds: number[] }[];
  teachers: { id: number; name: string }[];
  currentTeacherId: number;
  onClose: () => void;
  onSave: (draft: PairDraft) => void;
}) {
  const [form, setForm] = useState(draft);
  const teacherIds = creating
    ? disciplines.find((item) => item.id === Number(form.disciplineId))?.teacherIds ?? []
    : form.disciplineTeacherIds;
  const requiresReason = Boolean(form.disciplineId && form.pairTeacherId) && !teacherIds.includes(Number(form.pairTeacherId));

  const update = <K extends keyof PairDraft>(key: K, value: PairDraft[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        overlayClassName="cal-dialog-overlay"
        className="cal-dialog max-h-[calc(100svh-2rem)] gap-5 overflow-y-auto p-5 sm:max-w-lg sm:p-6"
      >
        <DialogHeader className="pr-8">
          <DialogTitle className="text-xl font-semibold">{creating ? "Новая пара" : "Изменить пару"}</DialogTitle>
          <DialogDescription>
            {creating ? "Заполните сведения о занятии." : `${form.disciplineLabel} · редактирование расписания.`}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          {creating && (
            <div className="grid gap-2">
              <Label htmlFor="pair-subject">Предмет и группа</Label>
              <Select value={form.disciplineId} onValueChange={(value) => update("disciplineId", value)}>
                <SelectTrigger id="pair-subject" className="h-10 w-full min-w-0">
                  <SelectValue placeholder="Выберите предмет и группу" />
                </SelectTrigger>
                <SelectContent position="popper" className="max-w-[calc(100vw-2rem)]">
                  {disciplines.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>{item.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <div className="col-span-2 grid min-w-0 gap-2 sm:col-span-1">
              <Label htmlFor="pair-date">Дата</Label>
              <FormDatePicker
                id="pair-date"
                value={form.date}
                onChange={(value) => update("date", value)}
                className="h-10 w-full min-w-0"
              />
            </div>
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="pair-start">Начало</Label>
              <TimePicker
                id="pair-start"
                value={form.timeStart}
                onChange={(value) => update("timeStart", value)}
                className="h-10 w-full min-w-0"
              />
            </div>
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="pair-end">Конец</Label>
              <TimePicker
                id="pair-end"
                value={form.timeEnd}
                onChange={(value) => update("timeEnd", value)}
                className="h-10 w-full min-w-0"
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pair-room">Аудитория</Label>
            <Input
              id="pair-room"
              className="h-10"
              value={form.room}
              maxLength={50}
              placeholder="Например, 3-14"
              onChange={(event) => update("room", event.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pair-teacher">Преподаватель</Label>
            <Select value={form.pairTeacherId} onValueChange={(value) => update("pairTeacherId", value)}>
              <SelectTrigger id="pair-teacher" className="h-10 w-full min-w-0">
                <SelectValue placeholder="Выберите преподавателя" />
              </SelectTrigger>
              <SelectContent position="popper" className="max-w-[calc(100vw-2rem)]">
                {teachers.map((teacher) => (
                  <SelectItem key={teacher.id} value={String(teacher.id)}>
                    {teacher.name}{teacher.id === currentTeacherId ? " · вы" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {requiresReason && (
            <div className="grid gap-2">
              <Label htmlFor="pair-reason">Причина замены <span className="text-destructive">*</span></Label>
              <Input
                id="pair-reason"
                className="h-10"
                value={form.substitutionReason}
                maxLength={200}
                placeholder="Болезнь, отпуск и т.п."
                onChange={(event) => update("substitutionReason", event.target.value)}
              />
            </div>
          )}
        </div>
        <DialogFooter className="-mx-5 -mb-5 flex-row justify-end px-5 sm:-mx-6 sm:-mb-6 sm:px-6">
          <Button type="button" variant="outline" size="lg" disabled={busy} onClick={onClose}>Отмена</Button>
          <Button
            type="button"
            size="lg"
            disabled={busy || !form.disciplineId || !form.date || !form.timeStart || !form.timeEnd || (requiresReason && !form.substitutionReason.trim())}
            onClick={() => onSave(form)}
          >
            {busy ? "Сохраняем…" : creating ? "Добавить" : "Сохранить"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
