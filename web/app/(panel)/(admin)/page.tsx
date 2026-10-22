import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  GraduationCap,
  KeyRound,
  Landmark,
  Presentation,
  Smartphone,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { DashboardGrid, type DashboardWidget } from "@/components/dashboard-grid";
import { HeatmapChartCard } from "@/components/heatmap-chart-card";
import { PaymentSummaryCard } from "@/components/payment-summary-card";
import { PeriodBarChartCard } from "@/components/period-bar-chart-card";
import { ProgressCard } from "@/components/progress-card";
import { DatabaseWidget, ErrorsWidget, ServicesWidget } from "@/components/system-widgets";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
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

interface CardSpec {
  key: EntityKey;
  desc: string;
  icon: LucideIcon;
}

/** Остальные разделы — карточки разделов в нижнем ряду. */
const SECTION_CARDS: CardSpec[] = [
  { key: "discipline", desc: "предметы и закрепление", icon: BookOpen },
  { key: "department", desc: "кафедры по деканатам", icon: Building2 },
  { key: "deanery", desc: "деканаты факультетов", icon: Landmark },
];

const QUICK_LINKS = [
  { href: "/workspace", label: "Кабинет преподавателя", icon: Presentation },
  { href: "/admin/devices", label: "Устройства преподавателей", icon: Smartphone },
  { href: "/access-keys", label: "Ключи входа", icon: KeyRound },
  { href: "/profile", label: "Профиль", icon: UserRound },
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
  teachers_total: { aggregate: { count: number } };
  curators: { curator_id: number }[];
  students_total: { aggregate: { count: number } };
  students_with_absences: { aggregate: { count: number } };
  groups_total: { aggregate: { count: number } };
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
  teachers_total: teacher_aggregate { aggregate { count } }
  curators: study_group(where: { curator_id: { _is_null: false } }) { curator_id }
  students_total: student_aggregate { aggregate { count } }
  students_with_absences: student_aggregate(where: { statuses: { present: { _eq: false } } }) {
    aggregate { count }
  }
  groups_total: study_group_aggregate { aggregate { count } }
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

  // Карточки-сравнения: кураторство, пропуски студентов, перегруженные группы
  const teachersTotal = extraData?.teachers_total.aggregate.count ?? 0;
  const curators = new Set((extraData?.curators ?? []).map((g) => g.curator_id)).size;
  const studentsTotal = extraData?.students_total.aggregate.count ?? 0;
  const studentsWithAbsences = extraData?.students_with_absences.aggregate.count ?? 0;
  const groupsTotal = extraData?.groups_total.aggregate.count ?? 0;
  const weekAgo = isoDay(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
  const perGroupLastWeek = new Map<number, number>();
  for (const r of absencesRows) {
    if (r.class.date < weekAgo) continue;
    const gid = r.class.discipline.group_id;
    perGroupLastWeek.set(gid, (perGroupLastWeek.get(gid) ?? 0) + 1);
  }
  const groupsOverloaded = [...perGroupLastWeek.values()].filter((n) => n > 20).length;
  const classesTotalCount = extraData?.classes_total.aggregate.count ?? 0;

  const maxCount = Math.max(
    1,
    teachersTotal,
    studentsTotal,
    groupsTotal,
    classesTotalCount
  );


/** Раскладка «Обзора» по умолчанию: 12 колонок на desktop, 6 на узких экранах.
 *  Пользовательская раскладка хранится в браузере и перекрывает эту. */
const DEFAULT_LAYOUTS: ResponsiveLayouts<"lg" | "md"> = {
  lg: [
    { i: "cmp-teachers", x: 0, y: 0, w: 3, h: 8, minW: 3 },
    { i: "cmp-students", x: 3, y: 0, w: 3, h: 8, minW: 3 },
    { i: "cmp-groups", x: 6, y: 0, w: 3, h: 8, minW: 3 },
    { i: "cmp-classes", x: 9, y: 0, w: 3, h: 8, minW: 3 },
    { i: "chart-months", x: 0, y: 8, w: 8, h: 16, minW: 4 },
    { i: "summary", x: 8, y: 8, w: 4, h: 16, minW: 4 },
    { i: "heatmap", x: 0, y: 24, w: 8, h: 26, minW: 4 },
    { i: "sections", x: 8, y: 24, w: 4, h: 26, minW: 4 },
    { i: "sys-services", x: 0, y: 50, w: 4, h: 15, minW: 4 },
    { i: "sys-database", x: 4, y: 50, w: 4, h: 15, minW: 3 },
    { i: "sys-errors", x: 8, y: 50, w: 4, h: 15, minW: 4 },
  ],
  md: [
    { i: "cmp-teachers", x: 0, y: 0, w: 3, h: 8, minW: 3 },
    { i: "cmp-students", x: 3, y: 0, w: 3, h: 8, minW: 3 },
    { i: "cmp-groups", x: 0, y: 8, w: 3, h: 8, minW: 3 },
    { i: "cmp-classes", x: 3, y: 8, w: 3, h: 8, minW: 3 },
    { i: "chart-months", x: 0, y: 16, w: 6, h: 16, minW: 4 },
    { i: "summary", x: 0, y: 32, w: 6, h: 17, minW: 4 },
    { i: "heatmap", x: 0, y: 49, w: 6, h: 26, minW: 4 },
    { i: "sections", x: 0, y: 75, w: 6, h: 24, minW: 4 },
    { i: "sys-services", x: 0, y: 99, w: 6, h: 15, minW: 4 },
    { i: "sys-database", x: 0, y: 114, w: 6, h: 12, minW: 3 },
    { i: "sys-errors", x: 0, y: 126, w: 6, h: 15, minW: 4 },
  ],
};

  const openLink = (key: EntityKey) => (
    <Button variant="ghost" size="sm" asChild>
      <Link href={PATH[key]}>
        Открыть
        <ArrowRight data-icon="inline-end" />
      </Link>
    </Button>
  );

  const widgets: DashboardWidget[] = [
    {
      key: "cmp-teachers",
      minW: 3,
      node: (
        <ProgressCard
          title="Преподаватели"
          icon={<UsersRound />}
          value={curators}
          max={Math.max(1, teachersTotal)}
          label="с кураторством"
          detail={`без кураторства: ${teachersTotal - curators}`}
          color="#3b82f6"
          segments={16}
          action={openLink("teacher")}
        />
      ),
    },
    {
      key: "cmp-students",
      minW: 3,
      node: (
        <ProgressCard
          title="Студенты"
          icon={<GraduationCap />}
          value={studentsWithAbsences}
          max={Math.max(1, studentsTotal)}
          label="с пропусками"
          detail={`без пропусков: ${studentsTotal - studentsWithAbsences}`}
          color="#10b981"
          segments={16}
          action={openLink("student")}
        />
      ),
    },
    {
      key: "cmp-groups",
      minW: 3,
      node: (
        <ProgressCard
          title="Группы"
          icon={<Users />}
          value={groupsOverloaded}
          max={Math.max(1, groupsTotal)}
          label="с >20 пропусков за неделю"
          detail={`всего групп: ${groupsTotal}`}
          color="#8b5cf6"
          segments={16}
          action={openLink("group")}
        />
      ),
    },
    {
      key: "cmp-classes",
      minW: 3,
      node: (
        <ProgressCard
          title="Занятия"
          icon={<CalendarDays />}
          value={classesTotalCount}
          max={maxCount}
          label="всего"
          detail="пары расписания"
          color="#f59e0b"
          segments={16}
          action={openLink("class")}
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
      key: "summary",
      minW: 4,
      node: (
        <PaymentSummaryCard
          className="h-full shadow-sm"
          color="#f59e0b"
          metricLabel="Пар в расписании"
          value={classesTotal}
          progress={Math.round((classesUpcoming / Math.max(1, classesTotal)) * 100)}
          progressLabel={`${classesUpcoming} впереди`}
          legend={[
            { label: "Будущие пары" },
            { label: "Прошедшие", color: "var(--muted)" },
          ]}
          title="Учебные данные системы"
          rows={[
            { label: "Преподавателей", value: count("teacher") ?? 0 },
            { label: "Студентов", value: `${count("student") ?? 0}` },
            { label: "Групп", value: count("group") ?? 0 },
            { label: "Дисциплин", value: disciplinesTotal },
          ]}
          action={{ label: "Все пары расписания", href: "/classes" }}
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
      key: "sections",
      minW: 4,
      node: (
        <Card size="sm" className="h-full">
          <CardHeader>
            <CardTitle>Разделы</CardTitle>
            <CardDescription>Справочники и расписание</CardDescription>
          </CardHeader>
          <CardContent>
            <ItemGroup className="gap-1">
              {SECTION_CARDS.map(({ key, desc, icon: Icon }) => (
                <Item key={key} variant="outline" size="sm" asChild>
                  <Link href={PATH[key]}>
                    <ItemMedia className="size-8 rounded-lg bg-muted">
                      <Icon className="size-4" />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{ENTITIES[key].label}</ItemTitle>
                      <ItemDescription>{desc}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <ArrowRight className="size-4 text-muted-foreground" />
                    </ItemActions>
                  </Link>
                </Item>
              ))}
            </ItemGroup>
          </CardContent>
        </Card>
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
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <h1 className="text-xl font-semibold">Обзор</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Управление учебными данными системы учёта посещаемости.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_LINKS.map(({ href, label, icon: Icon }) => (
            <Button key={href} variant="outline" size="sm" asChild>
              <Link href={href}>
                <Icon data-icon="inline-start" />
                {label}
              </Link>
            </Button>
          ))}
        </div>
      </div>

      {res.errors && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {res.errors.map((e) => e.message).join("; ")}
        </div>
      )}

      <DashboardGrid
        storageKey="admin:v2"
        defaultLayouts={DEFAULT_LAYOUTS}
        widgets={widgets}
      />
    </div>
  );
}
