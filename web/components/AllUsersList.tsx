"use client";

import { useState } from "react";
import Link from "next/link";
import { Gift, LayoutGrid, List, Mail, MapPin, Phone, Search, Sparkles, UsersRound, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Pager } from "@/components/Pager";
import {
  CARD_HAIRLINE,
  PERSON_CARD,
  PersonAvatar,
  PersonChip,
  plural,
} from "@/components/people-primitives";
import type { UserCard } from "@/lib/users";
import type { Role } from "@/lib/jwt";

const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "администратор",
  TEACHER: "преподаватель",
  STUDENT: "студент",
};

function filterHref(role: Role | "ALL", q: string): string {
  const params = new URLSearchParams();
  if (role !== "ALL") params.set("role", role);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/admin/users?${qs}` : "/admin/users";
}

function roleBadge(role: Role) {
  if (role === "ADMIN") return <Badge className="text-[10px]">админ</Badge>;
  if (role === "TEACHER") return <Badge variant="secondary" className="text-[10px]">преподаватель</Badge>;
  return <Badge variant="outline" className="text-[10px]">студент</Badge>;
}

function UserCardView({
  user,
  expanded,
  onToggle,
  index,
}: {
  user: UserCard;
  expanded: boolean;
  onToggle: () => void;
  index: number;
}) {
  const subtitle = user.position ?? user.place ?? ROLE_LABEL[user.role];
  return (
    <Card
      style={{ animationDelay: `${Math.min(index, 11) * 45}ms` }}
      className={PERSON_CARD}
    >
      <div className={CARD_HAIRLINE} />
      <CardContent className="relative grid gap-4 p-5">
        <div className="flex items-start gap-4">
          <PersonAvatar id={user.id} name={user.name} avatar={user.avatar} fallback={user.email} className="size-14" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="truncate text-[15px] leading-tight font-semibold tracking-tight">{user.name}</h3>
              {roleBadge(user.role)}
            </div>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <PersonChip icon={Mail} href={`mailto:${user.email}`}>
            {user.email}
          </PersonChip>
          {user.phone && (
            <PersonChip icon={Phone} href={`tel:${user.phone.replace(/[^\d+]/g, "")}`}>
              {user.phone}
            </PersonChip>
          )}
          {user.place && (
            <PersonChip icon={MapPin}>
              {user.place}
              {user.office ? ` · каб. ${user.office}` : ""}
            </PersonChip>
          )}
        </div>

        {user.bio && (
          <div>
            <p className={`text-sm leading-relaxed whitespace-pre-wrap text-pretty ${expanded ? "" : "line-clamp-3"}`}>
              {user.bio}
            </p>
            {user.bio.length > 160 && (
              <Button type="button" variant="link" className="mt-1 h-auto p-0 text-xs font-medium" onClick={onToggle}>
                {expanded ? "Свернуть" : "Читать целиком"}
              </Button>
            )}
          </div>
        )}

        {user.giftPrefs && (
          <div className="flex items-start gap-2 rounded-xl bg-muted/70 p-3 text-sm">
            <Gift className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">
              <span className="font-medium text-foreground">Любит в подарок: </span>
              {user.giftPrefs}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function UserRowView({
  user,
  expanded,
  onToggle,
  index,
}: {
  user: UserCard;
  expanded: boolean;
  onToggle: () => void;
  index: number;
}) {
  return (
    <div
      style={{ animationDelay: `${Math.min(index, 11) * 28}ms` }}
      className="animate-in fade-in slide-in-from-bottom-1 fill-mode-both motion-reduce:animate-none flex flex-wrap items-center gap-4 rounded-2xl border border-border/70 bg-card p-4 transition-colors duration-200 hover:border-foreground/15 hover:bg-accent/30"
    >
      <PersonAvatar id={user.id} name={user.name} avatar={user.avatar} fallback={user.email} className="size-12" />
      <div className="min-w-[13rem] flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-semibold tracking-tight">{user.name}</span>
          {roleBadge(user.role)}
        </div>
        <div className="truncate text-sm text-muted-foreground">{user.email}</div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {user.phone && (
          <PersonChip icon={Phone} href={`tel:${user.phone.replace(/[^\d+]/g, "")}`}>
            {user.phone}
          </PersonChip>
        )}
        {user.place && (
          <PersonChip icon={MapPin}>
            {user.place}
            {user.office ? ` · каб. ${user.office}` : ""}
          </PersonChip>
        )}
        {user.giftPrefs && (
          <PersonChip icon={Gift}>
            <span className="max-w-40">{user.giftPrefs}</span>
          </PersonChip>
        )}
      </div>

      {user.bio && (
        <Button type="button" variant="ghost" size="sm" className="text-xs" onClick={onToggle}>
          {expanded ? "Свернуть" : "Подробнее"}
        </Button>
      )}

      {expanded && user.bio && (
        <p className="w-full border-t border-border/70 pt-3 text-sm leading-relaxed whitespace-pre-wrap text-pretty">
          {user.bio}
        </p>
      )}
    </div>
  );
}

/** Все пользователи системы. Поиск, фильтр роли и постраничность — на сервере,
 *  вид (плитка/список) и раскрытие карточек — на клиенте. */
export function AllUsersList({
  items,
  total,
  page,
  pages,
  counts,
  role,
  q,
}: {
  items: UserCard[];
  total: number;
  page: number;
  pages: number;
  counts: Record<Role, number>;
  role: Role | "ALL";
  q: string;
}) {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [expanded, setExpanded] = useState<number[]>([]);
  const all = counts.ADMIN + counts.TEACHER + counts.STUDENT;

  const toggle = (id: number) =>
    setExpanded((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const filters: { role: Role | "ALL"; label: string; count: number }[] = [
    { role: "ALL", label: "Все", count: all },
    { role: "ADMIN", label: "Администраторы", count: counts.ADMIN },
    { role: "TEACHER", label: "Преподаватели", count: counts.TEACHER },
    { role: "STUDENT", label: "Студенты", count: counts.STUDENT },
  ];

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Все пользователи</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {total} из {all} учётных записей — аватары, контакты и почта всех, кто работает и учится в системе.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <form method="get" action="/admin/users" className="contents">
              {role !== "ALL" && <input type="hidden" name="role" value={role} />}
              <Input
                name="q"
                defaultValue={q}
                placeholder="Поиск: ФИО, почта, кафедра…"
                className="h-9 rounded-full bg-muted/40 pr-9 pl-9 transition-colors focus-visible:bg-background"
              />
            </form>
            {q && (
              <Button asChild variant="ghost" size="icon" className="absolute top-1/2 right-1 size-7 -translate-y-1/2 rounded-full">
                <a href={filterHref(role, "")} aria-label="Сбросить поиск">
                  <X className="size-3.5" />
                </a>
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

      <div className="flex flex-wrap gap-1.5">
        {filters.map((f) => (
          <Link key={f.role} href={filterHref(f.role, q)} aria-current={role === f.role ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${
              role === f.role
                ? "border-primary bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {f.label} · {f.count}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <Empty className="rounded-2xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia className="rounded-2xl">
              <UsersRound className="size-7" />
            </EmptyMedia>
            <EmptyTitle>Никого не нашлось</EmptyTitle>
            <EmptyDescription>Измените запрос или фильтр роли</EmptyDescription>
          </EmptyHeader>
          {(q || role !== "ALL") && (
            <div className="px-6 pb-6">
              <Button asChild variant="outline" size="sm">
                <a href="/admin/users">Сбросить фильтры</a>
              </Button>
            </div>
          )}
        </Empty>
      ) : view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((user, i) => (
            <UserCardView
              key={user.id}
              user={user}
              index={i}
              expanded={expanded.includes(user.id)}
              onToggle={() => toggle(user.id)}
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-2">
          {items.map((user, i) => (
            <UserRowView
              key={user.id}
              user={user}
              index={i}
              expanded={expanded.includes(user.id)}
              onToggle={() => toggle(user.id)}
            />
          ))}
        </div>
      )}

      <Pager page={page} pages={pages} query={{ q, ...(role !== "ALL" ? { role } : {}) }} basePath="/admin/users" />

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Sparkles className="size-3.5" />
        {role === "STUDENT"
          ? `Всего ${plural(counts.STUDENT, "студент", "студента", "студентов")} в системе.`
          : "У каждого преподавателя соцблок хранится в профиле — так его видят коллеги и студенты."}
      </p>
    </div>
  );
}