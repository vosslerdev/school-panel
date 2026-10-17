"use client";

import { useState } from "react";
import { cn } from "cn";
import {
  Building2,
  Gift,
  GraduationCap,
  LayoutGrid,
  List,
  MapPin,
  Maximize2,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { UserProfileDialog } from "@/components/UserProfileDialog";
import type { Colleague, ProfileCard } from "@/lib/teacher";

/** Клик по самой карточке человека открывает подробную визитку — то же окно,
 *  что у администратора на «Все пользователях». Вложенные кнопки и ссылки
 *  (телефон, «читать целиком») остаются отдельными действиями. */
function personClickProps(open: () => void) {
  return {
    role: "button" as const,
    tabIndex: 0,
    "aria-haspopup": "dialog" as const,
    onClick: open,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    },
  };
}

/** Клик по вложенному действию не должен открывать визитку. */
function stop(e: React.SyntheticEvent) {
  e.stopPropagation();
}

function PersonCard({
  person,
  expanded,
  onToggle,
  onOpenProfile,
  index,
}: {
  person: Colleague;
  expanded: boolean;
  onToggle: () => void;
  onOpenProfile: () => void;
  index: number;
}) {
  const title = [person.academicDegree, person.academicTitle].filter(Boolean).join(", ");
  const isAdmin = person.kind === "ADMIN";

  return (
    <Card
      style={{ animationDelay: `${Math.min(index, 11) * 45}ms` }}
      className={cn(PERSON_CARD, "cursor-pointer")}
      title="Открыть подробный профиль"
      {...personClickProps(onOpenProfile)}
    >
      {/* тонкая акцентная полоса сверху — появляется при наведении */}
      <div className={CARD_HAIRLINE} />

      <div className="relative grid gap-4 p-5">
        <div className="flex items-start gap-4">
          <PersonAvatar id={person.id} name={person.name} avatar={person.avatar} className="size-16" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="truncate text-[15px] leading-tight font-semibold tracking-tight">
                {person.name}
              </h3>
              <span className="pointer-events-none flex shrink-0 items-center gap-1.5">
                {isAdmin && (
                  <Badge variant="outline" className="gap-1 border-foreground/20 text-[10px]">
                    <ShieldCheck className="size-3" /> админ
                  </Badge>
                )}
                <Maximize2 className="size-3.5 text-muted-foreground" />
              </span>
            </div>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              {person.position ?? (isAdmin ? "администратор системы" : "преподаватель")}
            </p>
            {title && (
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                <GraduationCap className="size-3.5 shrink-0" />
                {title}
              </p>
            )}
          </div>
        </div>

        {(person.phone || person.office) && (
          <div className="flex flex-wrap gap-1.5">
            {person.phone && (
              <span onClick={stop} onKeyDown={stop}>
                <PersonChip icon={Phone} href={`tel:${person.phone.replace(/[^\d+]/g, "")}`}>
                  {person.phone}
                </PersonChip>
              </span>
            )}
            {person.office && (
              <PersonChip icon={MapPin}>
                каб. {person.office}
              </PersonChip>
            )}
            {!person.phone && !person.office && (
              <PersonChip icon={Building2}>
                {isAdmin ? "администрирование" : "контакты не указаны"}
              </PersonChip>
            )}
          </div>
        )}

        {person.bio && (
          <div className="relative">
            <p
              className={`text-sm leading-relaxed whitespace-pre-wrap text-pretty ${
                expanded ? "" : "line-clamp-3"
              }`}
            >
              {person.bio}
            </p>
            {!expanded && person.bio.length > 160 && (
              <Button
                type="button"
                variant="link"
                className="mt-1 h-auto p-0 text-xs font-medium"
                onClick={(e) => {
                  stop(e);
                  onToggle();
                }}
              >
                Читать целиком
              </Button>
            )}
            {expanded && (
              <Button
                type="button"
                variant="link"
                className="mt-1 h-auto p-0 text-xs font-medium"
                onClick={(e) => {
                  stop(e);
                  onToggle();
                }}
              >
                Свернуть
              </Button>
            )}
          </div>
        )}

        {person.giftPrefs && (
          <div className="flex items-start gap-2 rounded-xl bg-muted/70 p-3 text-sm">
            <Gift className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">
              <span className="font-medium text-foreground">Любит в подарок: </span>
              {person.giftPrefs}
            </span>
          </div>
        )}
      </div>
    </Card>
  );
}

function PersonRow({
  person,
  expanded,
  onToggle,
  onOpenProfile,
  index,
}: {
  person: Colleague;
  expanded: boolean;
  onToggle: () => void;
  onOpenProfile: () => void;
  index: number;
}) {
  const title = [person.academicDegree, person.academicTitle].filter(Boolean).join(", ");
  const isAdmin = person.kind === "ADMIN";
  return (
    <div
      style={{ animationDelay: `${Math.min(index, 11) * 30}ms` }}
      className="animate-in fade-in slide-in-from-bottom-1 fill-mode-both motion-reduce:animate-none flex cursor-pointer flex-wrap items-center gap-4 rounded-2xl border border-border/70 bg-card p-4 transition-colors duration-200 hover:border-foreground/15 hover:bg-accent/30"
      title="Открыть подробный профиль"
      {...personClickProps(onOpenProfile)}
    >
      <PersonAvatar id={person.id} name={person.name} avatar={person.avatar} className="size-12" />
      <div className="min-w-[13rem] flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-semibold tracking-tight">{person.name}</span>
          <span className="pointer-events-none flex shrink-0 items-center gap-1.5">
            {isAdmin && (
              <Badge variant="outline" className="text-[10px]">
                админ
              </Badge>
            )}
            <Maximize2 className="size-3.5 text-muted-foreground" />
          </span>
        </div>
        <div className="truncate text-sm text-muted-foreground">
          {person.position ?? (isAdmin ? "администратор системы" : "преподаватель")}
          {title ? ` · ${title}` : ""}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {person.phone && (
          <span onClick={stop} onKeyDown={stop}>
            <PersonChip icon={Phone} href={`tel:${person.phone.replace(/[^\d+]/g, "")}`}>
              {person.phone}
            </PersonChip>
          </span>
        )}
        {person.office && (
          <PersonChip icon={MapPin}>
            каб. {person.office}
          </PersonChip>
        )}
        {person.giftPrefs && (
          <PersonChip icon={Gift}>
            <span className="max-w-40 truncate">{person.giftPrefs}</span>
          </PersonChip>
        )}
      </div>

      {(person.bio || person.giftPrefs) && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-xs"
          onClick={(e) => {
            stop(e);
            onToggle();
          }}
        >
          {expanded ? "Свернуть" : "Показать целиком"}
        </Button>
      )}

      {expanded && person.bio && (
        <p className="w-full border-t border-border/70 pt-3 text-sm leading-relaxed whitespace-pre-wrap text-pretty">
          {person.bio}
        </p>
      )}
    </div>
  );
}

/** Список коллег: поиск и постраничность — на сервере, вид (плитка/список)
 *  и раскрытие карточек — на клиенте. */
export function ColleaguesList({
  items,
  total,
  page,
  pages,
  q,
}: {
  items: Colleague[];
  total: number;
  page: number;
  pages: number;
  q: string;
}) {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [expanded, setExpanded] = useState<number[]>([]);
  const [profile, setProfile] = useState<ProfileCard | null>(null);

  const toggle = (id: number) =>
    setExpanded((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  // Визитка открывается сразу по данным списка, а кафедра и руководитель
  // подставляются запросом: в permissions роли TEACHER этих связей нет.
  const openProfile = (person: Colleague) => {
    setProfile({ ...person, email: null, place: null, superior: null });
    void fetch(`/api/colleagues/${person.id}`)
      .then((r) => r.json())
      .then((r: { data?: { card?: ProfileCard } }) => {
        if (r.data?.card) setProfile(r.data.card);
      })
      .catch(() => undefined);
  };

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Мои коллеги</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {total
              ? `${total} ${plural(total, "преподаватель", "преподавателя", "преподавателей")} и администраторов — визитки, контакты и пожелания к подаркам.`
              : "Других преподавателей пока нет."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <form method="get" action="/teacher/colleagues" className="contents">
              <Input
                name="q"
                defaultValue={q}
                placeholder="Поиск: ФИО, должность, кабинет…"
                className="h-9 rounded-full bg-muted/40 pr-9 pl-9 transition-colors focus-visible:bg-background"
              />
            </form>
            {q && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-1/2 right-1 size-7 -translate-y-1/2 rounded-full"
                asChild
              >
                <a href="/teacher/colleagues" aria-label="Сбросить поиск">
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

      {items.length === 0 ? (
        <Empty className="rounded-2xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia className="rounded-2xl">
              {q ? <Search className="size-7" /> : <UsersRound className="size-7" />}
            </EmptyMedia>
            <EmptyTitle>{q ? "Никого не нашлось" : "Пока вы один"}</EmptyTitle>
            <EmptyDescription>
              {q
                ? "Попробуйте часть фамилии, должность или номер кабинета"
                : "Как только появятся другие преподаватели, они будут здесь"}
            </EmptyDescription>
          </EmptyHeader>
          {q && (
            <div className="px-6 pb-6">
              <Button asChild variant="outline" size="sm">
                <a href="/teacher/colleagues">Сбросить поиск</a>
              </Button>
            </div>
          )}
        </Empty>
      ) : view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((person, i) => (
            <PersonCard
              key={person.id}
              person={person}
              index={i}
              expanded={expanded.includes(person.id)}
              onToggle={() => toggle(person.id)}
              onOpenProfile={() => openProfile(person)}
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-2">
          {items.map((person, i) => (
            <PersonRow
              key={person.id}
              person={person}
              index={i}
              expanded={expanded.includes(person.id)}
              onToggle={() => toggle(person.id)}
              onOpenProfile={() => openProfile(person)}
            />
          ))}
        </div>
      )}

      <UserProfileDialog user={profile} onClose={() => setProfile(null)} />

      <Pager page={page} pages={pages} query={{ q }} basePath="/teacher/colleagues" />

      {total > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Sparkles className="size-3.5" />
          Клик по карточке открывает подробный профиль. Данные видны всем сотрудникам — учитывайте
          это, заполняя «о себе» и подарки.
        </p>
      )}
    </div>
  );
}