import type { ReactNode } from "react";
import {
  Activity,
  Archive,
  BellRing,
  BookMarked,
  BookOpen,
  Building2,
  CalendarDays,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  Landmark,
  Presentation,
  ScrollText,
  Smartphone,
  UserRound,
  Users,
  UsersRound,
} from "lucide-react";

import { DashboardGrid, type DashboardWidget } from "@/components/dashboard-grid";
import { HeatmapChartCard } from "@/components/heatmap-chart-card";
import { PeriodBarChartCard } from "@/components/period-bar-chart-card";
import { QuickActions, type QuickActionItem } from "@/components/quick-actions";
import { StatTile } from "@/components/stat-tile";
import { DatabaseWidget, ErrorsWidget, ServicesWidget } from "@/components/system-widgets";
import { buildStatsQuery, ENTITIES, EntityKey } from "@/lib/entities";
import { gql } from "@/lib/graphql";
import { cached, invalidate } from "@/lib/ttl-cache";
import type { ResponsiveLayouts } from "react-grid-layout";

export const dynamic = "force-dynamic";

type Stats = Partial<Record<EntityKey, { aggregate: { count: number } }>>;

const PATH: Record<EntityKey, string> = {
  teacher: "/teachers",
  student: "/students",
  group: "/groups",
  discipline: "/disciplines",
  class: "/classes",
  deanery: "/deaneries",
  department: "/departments",
};

/** Быстрые действия администратора: служебные разделы вне справочников
 *  (справочники сами стали плитками-счётчиками над виджетом). */
const ADMIN_ACTIONS: QuickActionItem[] = [
  { href: "/admin/import", label: "Импорт расписания", icon: <FileSpreadsheet />, color: "#f59e0b" },
  { href: "/workspace", label: "Кабинет преподавателя", icon: <Presentation />, color: "#3b82f6" },
  { href: "/admin/users", label: "Все пользователи", icon: <UsersRound />, color: "#8b5cf6" },
  { href: "/admin/devices", label: "Устройства", icon: <Smartphone />, color: "#06b6d4" },
  { href: "/access-keys", label: "Ключи входа", icon: <KeyRound />, color: "#f43f5e" },
  { href: "/alerts", label: "Алерты", icon: <BellRing />, color: "#10b981" },
  { href: "/admin/audit", label: "Журнал действий", icon: <ScrollText />, color: "#8b5cf6" },
  { href: "/health", label: "Проверка связи", icon: <Activity />, color: "#3b82f6" },
  { href: "/help", label: "База знаний", icon: <BookMarked />, color: "#f59e0b" },
  { href: "/profile", label: "Профиль", icon: <UserRound />, color: "#64748b" },
];

// Счётчики меняются редко: держим их 4 секунды, чтобы не опрашивать
// Constellation при каждом открытии дашборда.
const STATS_KEY = "dashboard:stats";
const EXTRA_KEY = "dashboard:extra";
const STATS_TTL_MS = 4000;

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

const MONTHS_SHORT = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

interface ExtraData {
  classes_total: { aggregate: { count: number } };
  classes_upcoming: { aggregate: { count: number } };
  disciplines_total: { aggregate: { count: number } };
  curators: { curator_id: number }[];
  students_total: { aggregate: { count: number } };
  students_archived: { aggregate: { count: number } };
  groups_total: { aggregate: { count: number } };
  groups_graduated: { aggregate: { count: number } };
  students_with_absences: { aggregate: { count: number } };
  absences: { class: { date: string; discipline: { group_id: number } } }[];
}

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Пропуски по месяцам за последние 12 месяцев. */
function monthlySeries(rows: { class: { date: string } }[]) {
  const now = new Date();
  const keys: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  const counts = new Map(keys.map((k) => [k, 0]));
  for (const r of rows) {
    const key = r.class.date.slice(0, 7);
    if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return keys.map((k) => {
    const [y, m] = k.split("-").map(Number);
    return { label: `${MONTHS_SHORT[m - 1]} ${String(y % 100).padStart(2, "0")}`, month: k, count: counts.get(k) ?? 0 };
  });
}

/** Тепловая карта пропусков: последние 8 недель × дни недели. */
function heatmapSeries(rows: { class: { date: string } }[]) {
  const now = new Date();
  // конец текущей недели (воскресенье)
  const weekEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (7 - (now.getDay() || 7)));
  const weeks: { label: string; values: number[] }[] = [];
  for (let w = 7; w >= 0; w--) {
    const end = new Date(weekEnd.getTime() - w * WEEK_MS);
    const start = new Date(end.getTime() - 6 * 24 * 60 * 60 * 1000);
    weeks.push({
      label: `${String(start.getDate()).padStart(2, "0")}.${String(start.getMonth() + 1).padStart(2, "0")}`,
      values: [0, 0, 0, 0, 0, 0, 0],
    });
    void end;
  }
  for (const r of rows) {
    const [y, m, d] = r.class.date.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const time = date.getTime();
    for (let w = 0; w < 8; w++) {
      const end = new Date(weekEnd.getTime() - w * WEEK_MS).getTime();
      const start = end - 6 * 24 * 60 * 60 * 1000;
      if (time >= start && time <= end + 12 * 60 * 60 * 1000) {
        const weekday = (date.getDay() || 7) - 1;
        weeks[7 - w].values[weekday] += 1;
        break;
      }
    }
  }
  return weeks;
}

/** Раскладка «Обзора» по умолчанию: 12 колонок на desktop, 6 на узких экранах.
 *  Пользовательская раскладка хранится в браузере и перекрывает эту. */
const DEFAULT_LAYOUTS: ResponsiveLayouts<"lg" | "md"> = {
  lg: [
    { i: "tile-teachers", x: 0, y: 0, w: 3, h: 7, minW: 2 },
    { i: "tile-students", x: 3, y: 0, w: 3, h: 7, minW: 2 },
    { i: "tile-groups", x: 6, y: 0, w: 3, h: 7, minW: 2 },
    { i: "tile-classes", x: 9, y: 0, w: 3, h: 7, minW: 2 },
    { i: "tile-disciplines", x: 0, y: 7, w: 3, h: 7, minW: 2 },
    { i: "tile-departments", x: 3, y: 7, w: 3, h: 7, minW: 2 },
    { i: "tile-deaneries", x: 6, y: 7, w: 3, h: 7, minW: 2 },
    { i: "tile-archive", x: 9, y: 7, w: 3, h: 7, minW: 2 },
    { i: "quick-actions", x: 0, y: 14, w: 12, h: 8, minW: 4 },
    { i: "chart-months", x: 0, y: 22, w: 6, h: 16, minW: 4 },
    { i: "heatmap", x: 6, y: 22, w: 6, h: 16, minW: 4 },
    { i: "sys-services", x: 0, y: 38, w: 4, h: 15, minW: 4 },
    { i: "sys-database", x: 4, y: 38, w: 4, h: 15, minW: 3 },
    { i: "sys-errors", x: 8, y: 38, w: 4, h: 15, minW: 4 },
  ],
  md: [
    { i: "tile-teachers", x: 0, y: 0, w: 3, h: 7, minW: 2 },
    { i: "tile-students", x: 3, y: 0, w: 3, h: 7, minW: 2 },
    { i: "tile-groups", x: 0, y: 7, w: 3, h: 7, minW: 2 },
    { i: "tile-classes", x: 3, y: 7, w: 3, h: 7, minW: 2 },
    { i: "tile-disciplines", x: 0, y: 14, w: 3, h: 7, minW: 2 },
    { i: "tile-departments", x: 3, y: 14, w: 3, h: 7, minW: 2 },
    { i: "tile-deaneries", x: 0, y: 21, w: 3, h: 7, minW: 2 },
    { i: "tile-archive", x: 3, y: 21, w: 3, h: 7, minW: 2 },
    { i: "quick-actions", x: 0, y: 28, w: 6, h: 8, minW: 4 },
    { i: "chart-months", x: 0, y: 36, w: 6, h: 16, minW: 4 },
    { i: "heatmap", x: 0, y: 52, w: 6, h: 16, minW: 4 },
    { i: "sys-services", x: 0, y: 68, w: 6, h: 15, minW: 4 },
    { i: "sys-database", x: 0, y: 83, w: 6, h: 12, minW: 3 },
    { i: "sys-errors", x: 0, y: 95, w: 6, h: 15, minW: 4 },
  ],
};

export default async function Dashboard() {
  const res = await cached(STATS_KEY, STATS_TTL_MS, () => gql<Stats>(buildStatsQuery()));
  // Ошибку не держим: следующий запрос должен попробовать снова.
  if (res.errors) invalidate(STATS_KEY);
  const stats = res.data;
  const count = (key: EntityKey) => stats?.[key]?.aggregate.count;

  const today = isoDay(new Date());
  const yearAgo = isoDay(new Date(Date.now() - 365 * 24 * 60 * 60 * 1000));
  const extra = await cached(EXTRA_KEY, STATS_TTL_MS, () =>
    gql<ExtraData>(
      `query DashboardExtra($from: date!, $monthsFrom: date!) {
  classes_total: class_aggregate { aggregate { count } }
  classes_upcoming: class_aggregate(where: { date: { _gte: $from } }) { aggregate { count } }
  disciplines_total: discipline_aggregate { aggregate { count } }
  curators: study_group(where: { curator_id: { _is_null: false } }) { curator_id }
  students_total: student_aggregate { aggregate { count } }
  students_archived: student_aggregate(where: { status: { _eq: "archived" } }) { aggregate { count } }
  groups_total: study_group_aggregate { aggregate { count } }
  groups_graduated: study_group_aggregate(where: { status: { _eq: "graduated" } }) { aggregate { count } }
  students_with_absences: student_aggregate(where: { statuses: { present: { _eq: false } } }) {
    aggregate { count }
  }
  absences: status(where: { present: { _eq: false }, class: { date: { _gte: $monthsFrom } } }) {
    class { date discipline { group_id } }
  }
}`,
      { from: today, monthsFrom: yearAgo },
    )
  );
  if (extra.errors) invalidate(EXTRA_KEY);
  const extraData = extra.data;
  const absencesRows = extraData?.absences ?? [];
  const classesTotal = extraData?.classes_total.aggregate.count ?? 0;
  const classesUpcoming = extraData?.classes_upcoming.aggregate.count ?? 0;
  const disciplinesTotal = extraData?.disciplines_total.aggregate.count ?? 0;

  const monthRows = monthlySeries(absencesRows);
  const heatRows = heatmapSeries(absencesRows);
  const last4 = heatRows.slice(4).flatMap((w) => w.values).reduce((s, v) => s + v, 0);
  const prev4 = heatRows.slice(0, 4).flatMap((w) => w.values).reduce((s, v) => s + v, 0);
  const heatDelta = prev4 ? (last4 - prev4) / prev4 : undefined;

  // Выпуск/архивация (решение владельца 2026-10-21): счётчики архива
  // живут на своих плитках, данные при этом никогда не удаляются.
  const teachersTotal = count("teacher") ?? 0;
  const studentsTotal = extraData?.students_total.aggregate.count ?? 0;
  const studentsArchived = extraData?.students_archived.aggregate.count ?? 0;
  const groupsTotal = extraData?.groups_total.aggregate.count ?? 0;
  const groupsGraduated = extraData?.groups_graduated.aggregate.count ?? 0;
  const curators = new Set((extraData?.curators ?? []).map((g) => g.curator_id)).size;

  const tile = (
    key: string,
    entity: EntityKey,
    icon: ReactNode,
    color: string,
    value: number,
    detail: string,
    label = ENTITIES[entity].label,
  ): DashboardWidget => ({
    key,
    minW: 2,
    node: (
      <StatTile
        href={PATH[entity]}
        icon={icon}
        color={color}
        value={value}
        label={label}
        detail={detail}
      />
    ),
  });

  const widgets: DashboardWidget[] = [
    tile("tile-teachers", "teacher", <UsersRound />, "#3b82f6", teachersTotal, `с кураторством: ${curators}`),
    tile(
      "tile-students",
      "student",
      <GraduationCap />,
      "#10b981",
      studentsTotal,
      `активных: ${studentsTotal - studentsArchived}`,
    ),
    tile(
      "tile-groups",
      "group",
      <Users />,
      "#8b5cf6",
      groupsTotal,
      `действующих: ${groupsTotal - groupsGraduated}`,
    ),
    tile("tile-classes", "class", <CalendarDays />, "#f59e0b", classesTotal, `впереди: ${classesUpcoming}`),
    tile("tile-disciplines", "discipline", <BookOpen />, "#f43f5e", disciplinesTotal, "предметы и закрепление"),
    tile("tile-departments", "department", <Building2 />, "#06b6d4", count("department") ?? 0, "кафедры по деканатам"),
    tile("tile-deaneries", "deanery", <Landmark />, "#84cc16", count("deanery") ?? 0, "деканаты факультетов"),
    tile(
      "tile-archive",
      "student",
      <Archive />,
      "#64748b",
      studentsArchived,
      `групп выпущено: ${groupsGraduated}`,
      "Архив",
    ),
    {
      key: "quick-actions",
      minW: 4,
      node: <QuickActions items={ADMIN_ACTIONS} className="h-full shadow-sm" />,
    },
    {
      key: "chart-months",
      minW: 4,
      node: (
        <PeriodBarChartCard
          className="h-full shadow-sm"
          title="Пропуски по месяцам"
          data={monthRows}
          xKey="label"
          yKey="count"
          groupKey="month"
          valueLabel="пропусков"
          format="number"
          grid="none"
          color="#f43f5e"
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
      key: "heatmap",
      minW: 4,
      node: (
        <HeatmapChartCard
          className="h-full shadow-sm"
          title="Пропуски: недели × дни недели"
          rows={heatRows}
          color="#f43f5e"
          columns={WEEKDAYS}
          unit="пропусков"
          delta={heatDelta}
          deltaLabel="к предыдущим 4 неделям"
          chartClassName="mx-auto w-full max-w-sm"
        />
      ),
    },
    {
      key: "sys-services",
      minW: 4,
      node: <ServicesWidget className="h-full shadow-sm" />,
    },
    {
      key: "sys-database",
      minW: 3,
      node: <DatabaseWidget className="h-full shadow-sm" />,
    },
    {
      key: "sys-errors",
      minW: 4,
      node: <ErrorsWidget className="h-full shadow-sm" />,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Обзор</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Управление учебными данными системы учёта посещаемости.
        </p>
      </div>

      {res.errors && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {res.errors.map((e) => e.message).join("; ")}
        </div>
      )}

      <DashboardGrid
        storageKey="admin:v3"
        defaultLayouts={DEFAULT_LAYOUTS}
        widgets={widgets}
      />
    </div>
  );
}
