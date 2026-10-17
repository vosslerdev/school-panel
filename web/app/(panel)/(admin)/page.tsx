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

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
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

/** Четыре основные сущности — счётчики верхнего ряда (как в блоке dashboard-01). */
const STAT_CARDS: CardSpec[] = [
  { key: "teacher", desc: "учётные записи и профили", icon: UsersRound },
  { key: "student", desc: "обучающиеся по группам", icon: GraduationCap },
  { key: "group", desc: "академические группы", icon: Users },
  { key: "class", desc: "пары расписания", icon: CalendarDays },
];

/** Остальные разделы — карточки разделов в нижнем ряду. */
const SECTION_CARDS: CardSpec[] = [
  { key: "discipline", desc: "предметы и закрепление", icon: BookOpen },
  { key: "department", desc: "кафедры по деканатам", icon: Building2 },
  { key: "deanery", desc: "деканаты факультетов", icon: Landmark },
];

const QUICK_LINKS = [
  { href: "/workspace", label: "Кабинет преподавателя", icon: Presentation },
  { href: "/admin/devices", label: "Устройства преподавателей", icon: Smartphone },
  { href: "/access-keys", label: "Коды и ключи входа", icon: KeyRound },
  { href: "/profile", label: "Профиль", icon: UserRound },
];

// Счётчики меняются редко: держим их 4 секунды, чтобы не опрашивать
// Constellation при каждом открытии дашборда.
const STATS_KEY = "dashboard:stats";
const STATS_TTL_MS = 4000;

export default async function Dashboard() {
  const res = await cached(STATS_KEY, STATS_TTL_MS, () => gql<Stats>(buildStatsQuery()));
  // Ошибку не держим: следующий запрос должен попробовать снова.
  if (res.errors) invalidate(STATS_KEY);
  const stats = res.data;
  const count = (key: EntityKey) => stats?.[key]?.aggregate.count;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <h1 className="text-xl font-semibold">Обзор</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Управление учебными данными системы учёта посещаемости.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/access-keys">
              <KeyRound data-icon="inline-start" />
              Коды и ключи входа
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/workspace">
              <Presentation data-icon="inline-start" />
              Кабинет
            </Link>
          </Button>
        </div>
      </div>

      {res.errors && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {res.errors.map((e) => e.message).join("; ")}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {STAT_CARDS.map(({ key, desc, icon: Icon }) => (
          <Card key={key}>
            <CardHeader className="border-b">
              <CardTitle className="flex items-center gap-2 text-sm text-muted-foreground">
                <Icon className="size-4" />
                {ENTITIES[key].label}
              </CardTitle>
              <CardDescription>{desc}</CardDescription>
              <CardAction>
                <Button variant="ghost" size="sm" asChild>
                  <Link href={PATH[key]}>
                    Открыть
                    <ArrowRight data-icon="inline-end" />
                  </Link>
                </Button>
              </CardAction>
              <div className="text-2xl font-semibold tracking-tight tabular-nums">
                {count(key) ?? "—"}
              </div>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Разделы</CardTitle>
            <CardDescription>Справочники и расписание</CardDescription>
          </CardHeader>
          <CardContent>
            <ItemGroup className="gap-1">
              {SECTION_CARDS.map(({ key, desc, icon: Icon }) => (
                <Item key={key} variant="outline" size="sm" asChild>
                  <Link href={PATH[key]}>
                    <ItemMedia className="size-9 rounded-lg bg-muted">
                      <Icon />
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

        <Card>
          <CardHeader>
            <CardTitle>Быстрые действия</CardTitle>
            <CardDescription>Переходы, которые нужны чаще всего</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            {QUICK_LINKS.map(({ href, label, icon: Icon }) => (
              <Button key={href} variant="outline" size="sm" className="w-full justify-start" asChild>
                <Link href={href}>
                  <Icon data-icon="inline-start" />
                  {label}
                </Link>
              </Button>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}