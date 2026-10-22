"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Presentation,
  RefreshCw,
  Server,
  UserRound,
  UserX,
  Users,
  UsersRound,
} from "lucide-react";
import { toast } from "@/components/ui/toast";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PaymentSummaryCard } from "@/components/payment-summary-card";
import { PeriodBarChartCard } from "@/components/period-bar-chart-card";
import { ProgressCard } from "@/components/progress-card";
import { DashboardGrid } from "@/components/dashboard-grid";
import type { ResponsiveLayouts } from "react-grid-layout";
import { Option } from "@/lib/entities";
import { SystemDashboard } from "@/components/SystemDashboard";

interface ApiResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

interface DashboardData {
  subjects: number;
  uniqueSubjects: number;
  groups: number;
  students: number;
  classesTotal: number;
  classesUpcoming: number;
  absences: number;
  absencesBySubject: { name: string; count: number }[];
  absencesByMonth: { month: string; count: number }[];
  nextClass: null | { date: string; time_start: string; room: string; discipline: string; group: string };
  perGroup: { group: string; students: number; subjects: number }[];
}

async function tapi<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch("/api/teacher", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

const MONTHS_SHORT = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

/** «2026-10» → «окт 26» — подпись периода на графике. */
function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return `${MONTHS_SHORT[(m ?? 1) - 1]} ${String(y % 100).padStart(2, "0")}`;
}

function fmtDate(d: string): string {
  const [y, m, day] = d.split("-");
  return `${day}.${m}.${y}`;
}

const TEACHER_LAYOUTS: ResponsiveLayouts<"lg" | "md"> = {
  lg: [
    { i: "summary", x: 0, y: 0, w: 4, h: 18, minW: 4 },
    { i: "chart-months", x: 4, y: 0, w: 8, h: 18, minW: 4 },
    { i: "progress-subjects", x: 0, y: 18, w: 4, h: 9, minW: 3 },
    { i: "progress-upcoming", x: 4, y: 18, w: 4, h: 9, minW: 3 },
    { i: "progress-attendance", x: 8, y: 18, w: 4, h: 9, minW: 3 },
  ],
  md: [
    { i: "summary", x: 0, y: 0, w: 6, h: 18, minW: 4 },
    { i: "chart-months", x: 0, y: 18, w: 6, h: 18, minW: 4 },
    { i: "progress-subjects", x: 0, y: 36, w: 6, h: 9, minW: 3 },
    { i: "progress-upcoming", x: 0, y: 45, w: 6, h: 9, minW: 3 },
    { i: "progress-attendance", x: 0, y: 54, w: 6, h: 9, minW: 3 },
  ],
};

export function WorkspaceDashboard({
  teacherId: ownId,
  canPick = false,
  systemTab = false,
  adminOnly = false,
}: {
  teacherId: number;
  canPick?: boolean;
  systemTab?: boolean;
  adminOnly?: boolean;
}) {
  const [view, setView] = useState<"teacher" | "system">(systemTab ? "system" : "teacher");
  const [teacherId, setTeacherId] = useState(ownId ? String(ownId) : "");
  const [teachers, setTeachers] = useState<Option[]>([]);
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    if (!canPick) return;
    void fetch("/api/entities/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "options", ref: "teacher" }),
    })
      .then((r) => r.json())
      .then((r) => {
        if (r.data) setTeachers(r.data.items);
      });
  }, [canPick]);

  const load = useCallback(() => {
    if (!teacherId) return;
    setData(null);
    void tapi<DashboardData>({ action: "dashboard", teacher_id: Number(teacherId) }).then((r) => {
      if (r.errors) toast({ message: r.errors.map((e) => e.message).join("; "), state: "error" });
      else if (r.data) setData(r.data);
    });
  }, [teacherId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="grid gap-4">
      {systemTab && (
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={view === "teacher" ? "default" : "outline"}
            onClick={() => setView("teacher")}
          >
            <Presentation /> Дашборд преподавателя
          </Button>
          <Button
            type="button"
            size="sm"
            variant={view === "system" ? "default" : "outline"}
            onClick={() => setView("system")}
          >
            <Server /> Система
          </Button>
        </div>
      )}
      {view === "system" && <SystemDashboard />}
      {view === "teacher" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Дашборд</h2>
              <p className="text-sm text-muted-foreground">
                Метрики ваших предметов, групп и студентов — обновляются в реальном времени.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={load}>
              <RefreshCw /> Обновить
            </Button>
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

          {!teacherId && (
            <p className="text-sm text-muted-foreground">Выберите преподавателя, чтобы увидеть метрики.</p>
          )}

          {teacherId && data === null && (
            <div className="grid gap-3 lg:grid-cols-3">
              <Skeleton className="h-72 rounded-xl" />
              <Skeleton className="h-72 rounded-xl lg:col-span-2" />
            </div>
          )}

          {teacherId && data !== null && (
            <>
              <DashboardGrid
                storageKey="teacher:v2"
                defaultLayouts={TEACHER_LAYOUTS}
                widgets={[
                  {
                    key: "summary",
                    minW: 4,
                    node: (
                      <PaymentSummaryCard
                        className="h-full shadow-sm"
                        color="#3b82f6"
                        metricLabel="Пропуски по моим предметам"
                        value={data.absences}
                        progress={Math.round(
                          ((data.classesTotal - data.absences) / Math.max(1, data.classesTotal)) * 100
                        )}
                        progressLabel={`${Math.round(
                          ((data.classesTotal - data.absences) / Math.max(1, data.classesTotal)) * 100
                        )}% без пропусков`}
                        legend={[
                          { label: "Без пропусков" },
                          { label: "Пропуски", color: "var(--muted)" },
                        ]}
                        title="Ваши занятия и студенты"
                        rows={[
                          { label: "Предметов", value: data.uniqueSubjects },
                          { label: "Групп", value: data.groups },
                          { label: "Студентов", value: data.students },
                          {
                            label: "Ближайшая пара",
                            value: data.nextClass
                              ? `${fmtDate(data.nextClass.date)} ${data.nextClass.time_start.slice(0, 5)} · ауд. ${data.nextClass.room}`
                              : "—",
                          },
                        ]}
                        action={{ label: "Открыть календарь", href: "/calendar" }}
                      />
                    ),
                  },
                  {
                    key: "chart-months",
                    minW: 4,
                    node: (
                      <PeriodBarChartCard
                        className="h-full shadow-sm"
                        title="Пропуски по месяцам"
                        data={data.absencesByMonth.map((m) => ({
                          label: monthLabel(m.month),
                          month: m.month,
                          count: m.count,
                        }))}
                        xKey="label"
                        yKey="count"
                        groupKey="month"
                        valueLabel="пропусков"
                        format="number"
                        grid="none"
                        color="#8b5cf6"
                        ranges={[
                          { value: "12m", label: "12М", points: 12 },
                          { value: "6m", label: "6М", points: 6 },
                          { value: "3m", label: "3М", points: 3 },
                        ]}
                        defaultRange="6m"
                      />
                    ),
                  },
                  {
                    key: "progress-subjects",
                    minW: 3,
                    node: (
                      <ProgressCard
                        title="Предметы"
                        icon={<BookOpen />}
                        color="#3b82f6"
                        value={data.uniqueSubjects}
                        max={Math.max(1, data.subjects)}
                        label="предметов"
                        detail={`${data.subjects} привязок к группам`}
                      />
                    ),
                  },
                  {
                    key: "progress-upcoming",
                    minW: 3,
                    node: (
                      <ProgressCard
                        title="Ближайшие пары"
                        icon={<CalendarDays />}
                        color="#8b5cf6"
                        value={data.classesUpcoming}
                        max={Math.max(1, data.classesTotal)}
                        label="пар впереди"
                        detail={data.nextClass ? fmtDate(data.nextClass.date) : "нет"}
                      />
                    ),
                  },
                  {
                    key: "progress-attendance",
                    minW: 3,
                    node: (
                      <ProgressCard
                        title="Посещаемость"
                        icon={<UserX />}
                        color="#10b981"
                        value={data.classesTotal - data.absences}
                        max={Math.max(1, data.classesTotal)}
                        label="занятий без пропусков"
                        detail={`${data.absences} пропусков`}
                      />
                    ),
                  },
                ]}
              />

              <div className="flex flex-wrap gap-2">
                <Button type="button" asChild variant="outline" size="sm">
                  <Link href="/teacher/subjects">
                    <BookOpen /> Предметы
                  </Link>
                </Button>
                <Button type="button" asChild variant="outline" size="sm">
                  <Link href="/absences">
                    <UserX /> Отметить посещаемость
                  </Link>
                </Button>
                <Button type="button" asChild variant="outline" size="sm">
                  <Link href="/teacher/curator">
                    <UserRound /> Кураторство
                  </Link>
                </Button>
                <Button type="button" asChild variant="outline" size="sm">
                  <Link href="/teacher/colleagues">
                    <UsersRound /> Мои коллеги
                  </Link>
                </Button>
                {adminOnly && (
                  <Button type="button" asChild variant="outline" size="sm">
                    <Link href="/admin/users">
                      <Users /> Все пользователи
                    </Link>
                  </Button>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
