"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Clock,
  GraduationCap,
  Layers,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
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

const BAR_COLORS = ["bg-blue-500", "bg-violet-500", "bg-emerald-500", "bg-amber-500", "bg-rose-500", "bg-cyan-500"];
const PALETTE = ["#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#f43f5e", "#06b6d4"];
const MONTHS_SHORT = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

/** Донат: доли значений по кругу, легенда справа. */
function DonutChart({ data, centerLabel }: { data: { label: string; value: number; color: string }[]; centerLabel: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 56;
  const C = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative size-40 shrink-0">
        <svg viewBox="0 0 160 160" className="size-full -rotate-90">
          <circle cx="80" cy="80" r={r} fill="none" strokeWidth="22" className="stroke-muted" />
          {total > 0 &&
            data.map((d) => {
              const frac = d.value / total;
              const seg = (
                <circle
                  key={d.label}
                  cx="80"
                  cy="80"
                  r={r}
                  fill="none"
                  strokeWidth="22"
                  stroke={d.color}
                  strokeDasharray={`${frac * C} ${C - frac * C}`}
                  strokeDashoffset={-acc * C}
                />
              );
              acc += frac;
              return seg;
            })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-2xl font-bold">{total}</div>
            <div className="text-[11px] text-muted-foreground">{centerLabel}</div>
          </div>
        </div>
      </div>
      <div className="grid min-w-40 gap-1.5 text-sm">
        {data.map((d) => (
          <div key={d.label} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
            <span className="truncate font-medium">{d.label}</span>
            <span className="text-muted-foreground ml-auto">{d.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Area-график: значения по месяцам с сеткой и точками. */
function AbsencesAreaChart({ data }: { data: { month: string; count: number }[] }) {
  const w = 560;
  const h = 190;
  const padL = 30;
  const padB = 26;
  const padT = 12;
  const max = Math.max(1, ...data.map((d) => d.count));
  const iw = w - padL - 14;
  const px = (i: number) => padL + (data.length === 1 ? iw / 2 : (i * iw) / (data.length - 1));
  const py = (v: number) => padT + (1 - v / max) * (h - padT - padB);
  const line = data.map((d, i) => `${i === 0 ? "M" : "L"} ${px(i)} ${py(d.count)}`).join(" ");
  const area = `${line} L ${px(data.length - 1)} ${h - padB} L ${px(0)} ${h - padB} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-44 w-full">
      <defs>
        <linearGradient id="absGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      {[0, max / 2, max].map((v, i) => (
        <g key={i}>
          <line x1={padL} x2={w - 10} y1={py(v)} y2={py(v)} className="stroke-border" strokeDasharray="3 4" strokeWidth="1" />
          <text x={padL - 6} y={py(v) + 3} textAnchor="end" className="fill-muted-foreground text-[9px]">
            {v}
          </text>
        </g>
      ))}
      <path d={area} fill="url(#absGrad)" />
      <path d={line} fill="none" stroke="#8b5cf6" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {data.map((d, i) => (
        <g key={d.month}>
          <circle cx={px(i)} cy={py(d.count)} r="3.5" fill="#8b5cf6" />
          <text x={px(i)} y={h - 8} textAnchor="middle" className="fill-muted-foreground text-[10px]">
            {MONTHS_SHORT[Number(d.month.slice(5, 7)) - 1]}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  hint,
  gradient,
}: {
  icon: typeof BookOpen;
  label: string;
  value: number;
  hint: string;
  gradient: string;
}) {
  return (
    <Card className={`border-0 bg-gradient-to-br text-white shadow-md ${gradient}`}>
      <CardContent className="flex items-center gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/20">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <div className="text-2xl leading-none font-bold">{value}</div>
          <div className="mt-1 truncate text-xs font-medium opacity-90">{label}</div>
          <div className="truncate text-[11px] opacity-75">{hint}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function fmtDate(d: string): string {
  const [y, m, day] = d.split("-");
  return `${day}.${m}.${y}`;
}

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
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      )}

      {teacherId && data !== null && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric
              icon={BookOpen}
              label="Предметы"
              value={data.uniqueSubjects}
              hint={`${data.subjects} привязок к группам`}
              gradient="from-blue-500 to-indigo-600"
            />
            <Metric
              icon={Layers}
              label="Группы"
              value={data.groups}
              hint="веду занятия"
              gradient="from-violet-500 to-purple-600"
            />
            <Metric
              icon={GraduationCap}
              label="Студенты"
              value={data.students}
              hint="во всех моих группах"
              gradient="from-emerald-500 to-teal-600"
            />
            <Metric
              icon={CalendarDays}
              label="Занятия"
              value={data.classesTotal}
              hint={`${data.classesUpcoming} впереди`}
              gradient="from-amber-500 to-orange-600"
            />
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <Card className="border-0 bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-md">
              <CardContent className="grid gap-2">
                <div className="flex items-center gap-2 text-xs font-medium tracking-wide uppercase opacity-80">
                  <Clock className="size-4" /> Следующее занятие
                </div>
                {data.nextClass ? (
                  <>
                    <div className="text-lg leading-tight font-bold">{data.nextClass.discipline}</div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm opacity-90">
                      <span>
                        {fmtDate(data.nextClass.date)} · {data.nextClass.time_start.slice(0, 5)}
                      </span>
                      <span>группа {data.nextClass.group}</span>
                      <span>ауд. {data.nextClass.room}</span>
                    </div>
                  </>
                ) : (
                  <div className="text-sm opacity-90">Занятий впереди нет — расписание пустое</div>
                )}
              </CardContent>
            </Card>

            <Card className="border-0 bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-md">
              <CardContent className="grid gap-2">
                <div className="flex items-center gap-2 text-xs font-medium tracking-wide uppercase opacity-80">
                  <UserX className="size-4" /> Пропуски по моим предметам
                </div>
                <div className="text-3xl font-bold">{data.absences}</div>
                <div className="text-sm opacity-90">всего неотработанных отметок «не пришёл»</div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Студенты по группам</CardTitle>
                <CardDescription>доли групп в общем числе студентов</CardDescription>
              </CardHeader>
              <CardContent>
                {data.perGroup.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Нет групп — добавьте предметы с группами</p>
                ) : (
                  <DonutChart
                    centerLabel="студентов"
                    data={data.perGroup.map((g, i) => ({ label: g.group, value: g.students, color: PALETTE[i % PALETTE.length] }))}
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Динамика пропусков</CardTitle>
                <CardDescription>мои предметы, последние 6 месяцев</CardDescription>
              </CardHeader>
              <CardContent>
                <AbsencesAreaChart data={data.absencesByMonth} />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Пропуски по предметам</CardTitle>
              <CardDescription>где чаще всего отмечают «не пришёл»</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {data.absencesBySubject.length === 0 ? (
                <p className="text-sm text-muted-foreground">Пропусков пока нет — графики наполнятся после отметок</p>
              ) : (
                data.absencesBySubject.slice(0, 8).map((s, i) => {
                  const max = data.absencesBySubject[0].count || 1;
                  return (
                    <div key={s.name} className="grid gap-1">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="truncate font-medium">{s.name}</span>
                        <Badge variant="destructive">{s.count}</Badge>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full rounded-full ${BAR_COLORS[i % BAR_COLORS.length]}`}
                          style={{ width: `${Math.round((s.count / max) * 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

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
