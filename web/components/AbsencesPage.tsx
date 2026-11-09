"use client";

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { CurrentDateTime } from "@/components/CurrentDateTime";
import { DateRangePicker, type AbsencesRangeValue } from "@/components/DateRangePicker";
import { toast } from "@/components/ui/toast";
import type { Option } from "@/lib/entities";

interface ApiResponse<T> {
  data?: T;
  errors?: { message: string }[];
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

interface AbsenceSummaryRow {
  discipline: string;
  group_id: number;
  group: string;
  absences: number;
}

const LATE_OPTIONS = [5, 10, 15, 20, 30, 45];

async function tapi<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch("/api/teacher", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

function classStart(item: Pick<ClassItem, "date" | "time_start">): number {
  return new Date(`${item.date}T${item.time_start}`).getTime();
}

function classEnd(item: Pick<ClassItem, "date" | "time_end">): number {
  return new Date(`${item.date}T${item.time_end}`).getTime();
}

export function nearestClassId(items: ClassItem[], now = new Date()): number | null {
  const time = now.getTime();
  const ongoing = items
    .filter((item) => classStart(item) <= time && classEnd(item) >= time)
    .sort((a, b) => classStart(b) - classStart(a) || a.id - b.id);
  if (ongoing[0]) return ongoing[0].id;

  const upcoming = items
    .filter((item) => classStart(item) > time)
    .sort((a, b) => classStart(a) - classStart(b) || a.id - b.id);
  if (upcoming[0]) return upcoming[0].id;

  const past = items
    .filter((item) => classEnd(item) < time && Number.isFinite(classEnd(item)))
    .sort((a, b) => classEnd(b) - classEnd(a) || a.id - b.id);
  return past[0]?.id ?? null;
}

function fmtDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "long",
    weekday: "short",
  });
}

function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (!("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`abs-reveal ${visible ? "is-visible" : ""} ${className}`}>
      {children}
    </div>
  );
}

function TeacherSelect({ value, onChange }: { value: number; onChange: (id: number) => void }) {
  const [teachers, setTeachers] = useState<Option[]>([]);

  useEffect(() => {
    void fetch("/api/entities/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "options", ref: "teacher" }),
    })
      .then((res) => res.json())
      .then((res: { data?: { items: Option[] } }) => {
        if (res.data) setTeachers(res.data.items);
      });
  }, []);

  return (
    <label className="abs-field abs-teacher">
      <span className="abs-label">Преподаватель</span>
      <select className="abs-select" value={value || ""} onChange={(event) => onChange(Number(event.target.value))}>
        <option value="" disabled>Выберите преподавателя</option>
        {teachers.map((teacher) => (
          <option key={teacher.id} value={teacher.id}>{teacher.label}</option>
        ))}
      </select>
    </label>
  );
}

function SummaryExport({
  groupId,
  range,
}: {
  groupId: number | null;
  range: AbsencesRangeValue;
}) {
  const [busy, setBusy] = useState<"xlsx" | "csv" | null>(null);

  const download = async (format: "xlsx" | "csv") => {
    setBusy(format);
    try {
      const res = await fetch("/api/reports/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "summary",
          format,
          group_id: groupId,
          date_from: range.from ?? null,
          date_to: range.to ?? null,
        }),
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as ApiResponse<unknown> | null;
        throw new Error(payload?.errors?.map((error) => error.message).join("; ") || "Не удалось выгрузить отчёт");
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const encoded = /filename\*=UTF-8''([^;]+)/.exec(disposition)?.[1];
      const filename = encoded ? decodeURIComponent(encoded) : `report.${format}`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast({ message: `Файл сохранён: ${filename}`, state: "success" });
    } catch (error) {
      toast({ message: error instanceof Error ? error.message : String(error), state: "error" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="abs-actions no-print">
      <button type="button" className="abs-button" disabled={busy !== null} onClick={() => void download("xlsx")}>
        {busy === "xlsx" ? "Excel…" : "Excel"}
      </button>
      <button type="button" className="abs-button" disabled={busy !== null} onClick={() => void download("csv")}>
        {busy === "csv" ? "CSV…" : "CSV"}
      </button>
      <button type="button" className="abs-button" onClick={() => window.print()}>Печать</button>
    </div>
  );
}

export function AbsencesPage({ teacherId, canPick = false }: { teacherId: number; canPick?: boolean }) {
  const [picked, setPicked] = useState(0);
  const active = canPick ? picked : teacherId;

  return (
    <div className="dash abs-page">
      <header className="dash-header">
        <div className="dash-header__meta">
          <span>Посещаемость · VSU.BY</span>
          <span className="no-print"><CurrentDateTime /></span>
        </div>
        <div className="dash-header__row">
          <div>
            <h1 className="dash-header__title">Отметка посещаемости</h1>
            <p className="dash-header__sub">
              Текущая или ближайшая пара выбирается автоматически. Останется проверить список и отметить студентов.
            </p>
          </div>
          <div className="dash-header__side">
            <span className="dash-header__rev">Журнал группы</span>
          </div>
        </div>
      </header>

      <div className="abs-layout">
        {canPick && <TeacherSelect value={active} onChange={setPicked} />}
        {canPick && !active ? (
          <p className="abs-empty">Выберите преподавателя, чтобы загрузить его ближайшую пару.</p>
        ) : (
          <AbsencesBody key={active} teacherId={active} />
        )}
      </div>
    </div>
  );
}

function AbsencesBody({ teacherId }: { teacherId: number }) {
  const [items, setItems] = useState<ClassItem[] | null>(null);
  const [classId, setClassId] = useState("");
  const [autoClassId, setAutoClassId] = useState<number | null>(null);
  const [roster, setRoster] = useState<RosterData | null>(null);
  const [marks, setMarks] = useState<Record<number, boolean>>({});
  const [lateFor, setLateFor] = useState<Record<number, number | null>>({});
  const [lateOpen, setLateOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<number | null>(null);
  const [summary, setSummary] = useState<AbsenceSummaryRow[] | null>(null);
  const [summaryGroup, setSummaryGroup] = useState("all");
  const [summaryRange, setSummaryRange] = useState<AbsencesRangeValue>({});
  const rosterRequest = useRef(0);

  const loadSummary = useCallback(() => {
    void tapi<{ items: AbsenceSummaryRow[] }>({
      action: "absences_summary",
      date_from: summaryRange.from ?? null,
      date_to: summaryRange.to ?? null,
    }).then((res) => {
      if (res.errors) toast({ message: res.errors.map((error) => error.message).join("; "), state: "error" });
      else if (res.data) setSummary(res.data.items);
    });
  }, [summaryRange.from, summaryRange.to]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const openClass = useCallback(async (id: string, automatic = false) => {
    const request = ++rosterRequest.current;
    setClassId(id);
    setAutoClassId(automatic ? Number(id) : null);
    setRoster(null);
    setMarks({});
    setLateFor({});
    setLateOpen(null);
    if (!id) return;

    setBusy(true);
    const res = await tapi<RosterData>({ action: "roster", teacher_id: teacherId, class_id: Number(id) });
    if (request !== rosterRequest.current) return;
    setBusy(false);
    if (res.errors || !res.data) {
      toast({
        message: "Не удалось открыть занятие",
        state: "error",
        description: res.errors?.map((error) => error.message).join("; "),
      });
      return;
    }
    setRoster(res.data);
    setMarks(Object.fromEntries(res.data.statuses.map((status) => [status.student_id, status.present])));
    setLateFor(Object.fromEntries(res.data.statuses.map((status) => [status.student_id, status.late_minutes])));
  }, [teacherId]);

  useEffect(() => {
    let active = true;
    setItems(null);
    setRoster(null);
    setClassId("");
    void tapi<{ items: ClassItem[] }>({ action: "schedule", teacher_id: teacherId }).then((res) => {
      if (!active) return;
      if (res.errors) {
        setItems([]);
        toast({ message: res.errors.map((error) => error.message).join("; "), state: "error" });
        return;
      }
      const list = res.data?.items ?? [];
      setItems(list);
      const nearest = nearestClassId(list);
      if (nearest !== null) void openClass(String(nearest), true);
    });
    return () => {
      active = false;
      rosterRequest.current += 1;
    };
  }, [teacherId, openClass]);

  const summaryGroups = useMemo(
    () => [...new Map((summary ?? []).map((row) => [row.group_id, row.group])).entries()].sort((a, b) => a[1].localeCompare(b[1])),
    [summary],
  );
  const summarySorted = useMemo(
    () => (summary ?? [])
      .filter((row) => summaryGroup === "all" || String(row.group_id) === summaryGroup)
      .sort((a, b) => b.absences - a.absences || a.discipline.localeCompare(b.discipline)),
    [summary, summaryGroup],
  );
  const summaryTotal = summarySorted.reduce((sum, row) => sum + row.absences, 0);

  const markOnRoster = async (studentId: number, mark: "present" | "absent") => {
    if (!roster) return;
    const previousMark = marks[studentId];
    const previousLate = lateFor[studentId];
    setPending(studentId);
    setMarks((current) => ({ ...current, [studentId]: mark !== "absent" }));
    setLateFor((current) => ({ ...current, [studentId]: mark === "present" ? null : previousLate }));
    const res = await tapi({
      action: "set_presence",
      teacher_id: teacherId,
      class_id: roster.class.id,
      student_id: studentId,
      mark,
    });
    setPending(null);
    if (res.errors) {
      setMarks((current) => ({ ...current, [studentId]: previousMark }));
      setLateFor((current) => ({ ...current, [studentId]: previousLate }));
      toast({ message: "Не удалось отметить", state: "error", description: res.errors.map((error) => error.message).join("; ") });
      return;
    }
    toast({ message: mark === "absent" ? "Отмечено: не пришёл" : "Отмечено: присутствует", state: "success" });
    loadSummary();
  };

  const markLate = async (studentId: number, minutes: number) => {
    if (!roster) return;
    const previousMark = marks[studentId];
    const previousLate = lateFor[studentId];
    setPending(studentId);
    setMarks((current) => ({ ...current, [studentId]: true }));
    setLateFor((current) => ({ ...current, [studentId]: minutes }));
    setLateOpen(null);
    const res = await tapi({
      action: "set_presence",
      teacher_id: teacherId,
      class_id: roster.class.id,
      student_id: studentId,
      mark: "late",
      minutes,
    });
    setPending(null);
    if (res.errors) {
      setMarks((current) => ({ ...current, [studentId]: previousMark }));
      setLateFor((current) => ({ ...current, [studentId]: previousLate }));
      toast({ message: "Не удалось отметить", state: "error", description: res.errors.map((error) => error.message).join("; ") });
      return;
    }
    toast({ message: `Отмечено: опоздание на ${minutes} мин`, state: "success" });
    loadSummary();
  };

  return (
    <>
      <Reveal>
        <section className="abs-filter" aria-label="Фильтр занятия">
          <label className="abs-field">
            <span className="abs-label">Пара</span>
            <select
              className="abs-select"
              value={classId}
              disabled={items === null || items.length === 0}
              onChange={(event) => void openClass(event.target.value)}
            >
              {items === null && <option value="">Загружаем расписание…</option>}
              {items?.length === 0 && <option value="">В расписании нет пар</option>}
              {(items ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {fmtDate(item.date)} · {item.time_start.slice(0, 5)}–{item.time_end.slice(0, 5)} · {item.discipline.name} · {item.discipline.group.name} · ауд. {item.room}
                </option>
              ))}
            </select>
          </label>
          <p className="abs-filter__hint" aria-live="polite">
            {autoClassId !== null && String(autoClassId) === classId
              ? "Выбрана текущая или ближайшая по времени пара. Можно изменить вручную."
              : "Фильтр по всем парам преподавателя."}
          </p>
        </section>
      </Reveal>

      <div className="abs-columns">
        <Reveal>
          <section className="abs-panel" aria-label="Список студентов">
            <div className="abs-panel__head">
              <div>
                <span className="abs-kicker">Ведомость</span>
                <h2>{roster ? roster.class.discipline.name : "Список группы"}</h2>
                <p>
                  {roster
                    ? `${roster.class.discipline.group.name} · ${fmtDate(roster.class.date)} · ${roster.class.time_start.slice(0, 5)}–${roster.class.time_end.slice(0, 5)} · ауд. ${roster.class.room}`
                    : "Пара появится здесь автоматически после загрузки расписания."}
                </p>
              </div>
              {roster && <span className="abs-tag abs-tag--neutral">{roster.students.length} студентов</span>}
            </div>

            {busy ? (
              <p className="abs-empty">Загружаем список студентов…</p>
            ) : !roster ? (
              <p className="abs-empty">{items?.length === 0 ? "У преподавателя пока нет пар в расписании." : "Определяем текущую или ближайшую пару…"}</p>
            ) : roster.students.length === 0 ? (
              <p className="abs-empty">В этой группе пока нет студентов.</p>
            ) : (
              <div className="abs-students">
                {roster.students.map((student) => {
                  const late = Number(lateFor[student.id]) > 0;
                  const present = marks[student.id] === true;
                  const absent = marks[student.id] === false;
                  return (
                    <article key={student.id} className="abs-student">
                      <div className="abs-student__main">
                        <div>
                          <h3>{student.name}</h3>
                          <p className={absent ? "is-absent" : present ? "is-present" : ""}>
                            {present ? (late ? `Опоздал на ${lateFor[student.id]} мин` : "Присутствует") : absent ? "Не пришёл" : "Отметка не проставлена"}
                          </p>
                        </div>
                        <div className="abs-student__actions">
                          <button
                            type="button"
                            className={`abs-button ${present && !late ? "abs-button--primary" : ""}`}
                            aria-pressed={present && !late}
                            disabled={pending !== null}
                            onClick={() => void markOnRoster(student.id, "present")}
                          >
                            Пришёл
                          </button>
                          <button
                            type="button"
                            className={`abs-button ${present && late ? "abs-button--late" : ""}`}
                            aria-pressed={present && late}
                            aria-expanded={lateOpen === student.id}
                            disabled={pending !== null}
                            onClick={() => setLateOpen(lateOpen === student.id ? null : student.id)}
                          >
                            Опоздал
                          </button>
                          <button
                            type="button"
                            className={`abs-button ${absent ? "abs-button--absent" : ""}`}
                            aria-pressed={absent}
                            disabled={pending !== null}
                            onClick={() => void markOnRoster(student.id, "absent")}
                          >
                            Не пришёл
                          </button>
                        </div>
                      </div>
                      {lateOpen === student.id && (
                        <div className="abs-late" aria-label={`Опоздание: ${student.name}`}>
                          <span>Минут опоздания</span>
                          <div>
                            {LATE_OPTIONS.map((minutes) => (
                              <button key={minutes} type="button" className="abs-button" onClick={() => void markLate(student.id, minutes)}>
                                {minutes}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </Reveal>

        <Reveal>
          <section className="abs-panel abs-summary print-area" aria-label="Сводка пропусков">
            <div className="abs-panel__head abs-summary__head">
              <div>
                <span className="abs-kicker">Отчёт</span>
                <h2>Пропуски по предметам</h2>
                <p>
                  {summaryRange.from || summaryRange.to
                    ? `Период: с ${summaryRange.from ?? "начала"} по ${summaryRange.to ?? "сегодня"}.`
                    : "Сводка по всем занятиям и выбранной группе."}
                </p>
              </div>
              <SummaryExport
                groupId={summaryGroup === "all" ? null : Number(summaryGroup)}
                range={summaryRange}
              />
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <label className="abs-field abs-summary__filter">
                <span className="abs-label">Группа</span>
                <select className="abs-select" value={summaryGroup} onChange={(event) => setSummaryGroup(event.target.value)}>
                  <option value="all">Все группы</option>
                  {summaryGroups.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              <DateRangePicker value={summaryRange} onChange={setSummaryRange} className="no-print" />
            </div>
            <div className="abs-table-wrap">
              <table className="abs-table">
                <thead>
                  <tr><th>Предмет</th><th>Группа</th><th>Пропуски</th></tr>
                </thead>
                <tbody>
                  {summary === null ? (
                    <tr><td colSpan={3}>Загружаем сводку…</td></tr>
                  ) : summarySorted.length === 0 ? (
                    <tr><td colSpan={3}>Пропусков нет</td></tr>
                  ) : (
                    summarySorted.map((row) => (
                      <tr key={`${row.group_id}:${row.discipline}`}>
                        <td>{row.discipline}</td>
                        <td>{row.group}</td>
                        <td><span className="abs-tag abs-tag--red">{row.absences}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {summarySorted.length > 0 && <p className="abs-total">Всего пропусков <strong>{summaryTotal}</strong></p>}
          </section>
        </Reveal>
      </div>
    </>
  );
}
