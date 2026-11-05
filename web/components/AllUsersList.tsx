"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Gift,
  Landmark,
  LayoutGrid,
  List,
  Mail,
  MapPin,
  Maximize2,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  UserPlus,
  UsersRound,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { toast } from "@/components/ui/toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Pager } from "@/components/Pager";
import { UserProfileDialog } from "@/components/UserProfileDialog";
import {
  CARD_HAIRLINE,
  PERSON_CARD,
  PersonAvatar,
  PersonChip,
  ROLE_LABEL,
  RoleBadge,
} from "@/components/people-primitives";
import { COMPANY_EMAIL_SUFFIX, withCompanyDomain } from "@/lib/company";
import type { Option } from "@/lib/entities";
import type { UserCard } from "@/lib/users";
import type { ProfileCard } from "@/lib/teacher";
import type { Role } from "@/lib/jwt";

function filterHref(role: Role | "ALL", q: string): string {
  const params = new URLSearchParams();
  if (role !== "ALL") params.set("role", role);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/admin/users?${qs}` : "/admin/users";
}

/** Создание учётной записи администратора: глобальной или привязанной к
 *  деканату (ADR-001, роль DEAN_ADMIN). Пароль задаёт тот, кто создаёт:
 *  новый администратор входит им по почте. Потом пароль админа деканата
 *  может сбросить глобальный администратор на «Профиле»; пароль
 *  глобального администратора меняет только `scripts/create_user.py
 *  --reset`, поэтому подтверждение в форме обязательно. */
function AddAdminDialog({
  open,
  onOpenChange,
  limitReached,
  maxAdmins,
  actorRole,
  actorDeaneryId,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  limitReached: boolean;
  maxAdmins: number;
  actorRole: Role;
  actorDeaneryId: number | null;
  onCreated: () => void;
}) {
  const deaneryOnly = actorRole === "DEAN_ADMIN";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [scope, setScope] = useState<"global" | "deanery">(deaneryOnly ? "deanery" : "global");
  const [deaneries, setDeaneries] = useState<Option[]>([]);
  const [deaneryId, setDeaneryId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selectedDeaneryId = deaneryOnly ? String(actorDeaneryId ?? "") : deaneryId;

  // Справочник нужен только глобальному ADMIN для выбора деканата.
  // DEAN_ADMIN получает деканат из своей сессии и список не загружает.
  useEffect(() => {
    if (deaneryOnly || !open || scope !== "deanery" || deaneries.length > 0) return;
    void fetch("/api/entities/deanery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "options", ref: "deanery" }),
    })
      .then((r) => r.json())
      .then((r: { data?: { items: Option[] } }) => {
        if (r.data) setDeaneries(r.data.items);
      });
  }, [deaneryOnly, open, scope, deaneries.length]);

  /** лимит действует только на глобальных администраторов */
  const globalFull = !deaneryOnly && limitReached && scope === "global";

  const close = () => {
    onOpenChange(false);
    setEmail("");
    setPassword("");
    setRepeat("");
    setScope(deaneryOnly ? "deanery" : "global");
    setDeaneryId("");
    setError("");
  };

  const submit = async () => {
    if (password !== repeat) {
      setError("Пароли не совпадают");
      return;
    }
    if (scope === "deanery" && selectedDeaneryId === "") {
      setError("Выберите деканат");
      return;
    }
    setBusy(true);
    setError("");
    const res = await fetch("/api/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // домен компании дописывается сам, если введено только имя ящика
      body: JSON.stringify({
        email: withCompanyDomain(email),
        password,
        ...(scope === "deanery" ? { deaneryId: Number(selectedDeaneryId) } : {}),
      }),
    }).then((r) => r.json());
    setBusy(false);
    if (res.errors || !res.ok) {
      setError((res.errors ?? []).map((e: { message: string }) => e.message).join("; ") || "Не удалось создать");
      return;
    }
    toast({
      message: scope === "deanery" ? "Администратор деканата создан" : "Администратор создан",
      state: "success",
      description: `${res.data.email} — передайте пароль новому администратору`,
    });
    onCreated();
    close();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Новый администратор</DialogTitle>
          <DialogDescription>
            Глобальный администратор получает полный доступ к данным, импорт и выгрузку, администратор
            деканата работает только с данными своего деканата (ADR-001). Пароль задаётся здесь и
            показывается один раз — передайте его новому администратору, сменить его в веб-клиенте
            нельзя. Глобальных администраторов может быть не больше {maxAdmins}.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="admin-email">Почта</Label>
            <Input
              id="admin-email"
              type="email"
              autoComplete="off"
              placeholder={`фамилия${COMPANY_EMAIL_SUFFIX}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="admin-password">Пароль</Label>
              <Input
                id="admin-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="admin-repeat">Ещё раз</Label>
              <Input
                id="admin-repeat"
                type="password"
                autoComplete="new-password"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void submit();
                }}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Пароль — не меньше 8 символов. Домен {COMPANY_EMAIL_SUFFIX} подставится сам, если ввести
            только имя ящика.
          </p>
          {deaneryOnly ? (
            <div className="grid gap-1.5">
              <Label>Права</Label>
              <p className="rounded-xl border border-border/70 bg-muted/50 p-3 text-sm text-muted-foreground">
                Новая учётная запись получит роль администратора вашего деканата. Глобальный доступ и
                выбор другого деканата недоступны.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-1.5">
                <Label>Права</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button
                    type="button"
                    variant={scope === "global" ? "default" : "outline"}
                    aria-pressed={scope === "global"}
                    onClick={() => setScope("global")}
                    className="h-auto flex-col items-start gap-0.5 px-3 py-2 text-left"
                  >
                    <span className="text-sm font-medium">Глобальный</span>
                    <span className="text-xs opacity-75">Полный доступ ко всем данным</span>
                  </Button>
                  <Button
                    type="button"
                    variant={scope === "deanery" ? "default" : "outline"}
                    aria-pressed={scope === "deanery"}
                    onClick={() => setScope("deanery")}
                    className="h-auto flex-col items-start gap-0.5 px-3 py-2 text-left"
                  >
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <Landmark className="size-3.5" />
                      По деканату
                    </span>
                    <span className="text-xs opacity-75">Только свой деканат</span>
                  </Button>
                </div>
              </div>
              {scope === "deanery" && (
                <div className="grid gap-1.5">
                  <Label htmlFor="admin-deanery">Деканат</Label>
                  <Select value={deaneryId} onValueChange={setDeaneryId}>
                    <SelectTrigger id="admin-deanery">
                      <SelectValue placeholder="Выберите деканат" />
                    </SelectTrigger>
                    <SelectContent>
                      {deaneries.map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </>
          )}
          {error !== "" && <p className="text-sm text-destructive">{error}</p>}
          {globalFull && (
            <p className="flex items-start gap-2 rounded-xl border border-border/70 bg-muted/50 p-3 text-sm">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span className="text-muted-foreground">
                Администраторов уже {maxAdmins} — это предел. Освободите место, удалив лишнюю учётную
                запись, или обратитесь к тому, кто завёл стенд.
              </span>
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={busy}>
            Отмена
          </Button>
          <Button
            onClick={() => void submit()}
            disabled={
              busy || globalFull || email === "" || password === "" || (scope === "deanery" && selectedDeaneryId === "")
            }
          >
            {busy ? <Spinner data-icon="inline-start" /> : <UserPlus data-icon="inline-start" />}
            Создать
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Кнопка-вызов подробной визитки из правого верхнего угла карточки и строки. */

/** Карточка списка в том же виде, что ждёт визитка (общий ProfileCard). */
function toProfileCard(user: UserCard): ProfileCard {
  return {
    id: user.id,
    kind: user.role,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    bio: user.bio,
    giftPrefs: user.giftPrefs,
    phone: user.phone,
    position: user.position,
    office: user.office,
    academicDegree: user.academicDegree,
    academicTitle: user.academicTitle,
    place: user.place,
    superior: user.superior,
    deanery: user.deaneryName,
  };
}

/** Кнопка-вызов подробной визитки из правого верхнего угла карточки и строки. */
function ProfileTrigger({ user, onOpen }: { user: UserCard; onOpen: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={onOpen}
      aria-label={`Открыть профиль: ${user.name}`}
      className="size-8 shrink-0 rounded-full bg-background/80 transition-colors hover:border-foreground/25 hover:bg-accent"
    >
      <Maximize2 className="size-3.5" />
    </Button>
  );
}

function UserCardView({
  user,
  expanded,
  onToggle,
  onOpenProfile,
  open,
  index,
}: {
  user: UserCard;
  expanded: boolean;
  onToggle: () => void;
  onOpenProfile: () => void;
  open: boolean;
  index: number;
}) {
  const subtitle = user.position ?? user.place ?? user.deaneryName ?? ROLE_LABEL[user.role];
  return (
    <Card
      style={{ animationDelay: `${Math.min(index, 11) * 45}ms` }}
      className={open ? `${PERSON_CARD} ring-2 ring-foreground/20` : PERSON_CARD}
    >
      <div className={CARD_HAIRLINE} />
      <CardContent className="relative grid gap-4 p-5">
        <div className="flex items-start gap-4">
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label={`Открыть профиль: ${user.name}`}
            className="rounded-full transition-transform duration-200 hover:scale-105 motion-reduce:hover:scale-100"
          >
            <PersonAvatar id={user.id} name={user.name} avatar={user.avatar} fallback={user.email} className="size-14" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="truncate text-[15px] leading-tight font-semibold tracking-tight">{user.name}</h3>
              <ProfileTrigger user={user} onOpen={onOpenProfile} />
            </div>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
              <span className="truncate">{subtitle}</span>
              <RoleBadge role={user.role} className="shrink-0" />
            </p>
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
          {user.deaneryName && <PersonChip icon={Landmark}>{user.deaneryName}</PersonChip>}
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
  onOpenProfile,
  open,
  index,
}: {
  user: UserCard;
  expanded: boolean;
  onToggle: () => void;
  onOpenProfile: () => void;
  open: boolean;
  index: number;
}) {
  return (
    <div
      style={{ animationDelay: `${Math.min(index, 11) * 28}ms` }}
      className={`animate-in fade-in slide-in-from-bottom-1 fill-mode-both motion-reduce:animate-none flex flex-wrap items-center gap-4 rounded-2xl border border-border/70 bg-card p-4 transition-colors duration-200 hover:border-foreground/15 hover:bg-accent/30 ${open ? "ring-2 ring-foreground/20" : ""}`}
    >
      <button
        type="button"
        onClick={onOpenProfile}
        aria-label={`Открыть профиль: ${user.name}`}
        className="rounded-full transition-transform duration-200 hover:scale-105 motion-reduce:hover:scale-100"
      >
        <PersonAvatar id={user.id} name={user.name} avatar={user.avatar} fallback={user.email} className="size-12" />
      </button>
      <div className="min-w-[13rem] flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-semibold tracking-tight">{user.name}</span>
          <RoleBadge role={user.role} />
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
        {user.deaneryName && <PersonChip icon={Landmark}>{user.deaneryName}</PersonChip>}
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

      <ProfileTrigger user={user} onOpen={onOpenProfile} />

      {expanded && user.bio && (
        <p className="w-full border-t border-border/70 pt-3 text-sm leading-relaxed whitespace-pre-wrap text-pretty">
          {user.bio}
        </p>
      )}
    </div>
  );
}

/** Все пользователи системы. Поиск, фильтр роли и постраничность — на сервере,
 *  вид (плитка/список) и раскрытие карточек, подробная визитка — на клиенте. */
export function AllUsersList({
  items,
  total,
  page,
  pages,
  counts,
  role,
  q,
  maxAdmins,
  actorRole,
  actorDeaneryId,
}: {
  items: UserCard[];
  total: number;
  page: number;
  pages: number;
  counts: Record<Role, number>;
  role: Role | "ALL";
  q: string;
  /** сколько учётных записей администратора допустимо (пропсывает страница:
   *  константа живёт в server-only модуле и в клиент не попадает) */
  maxAdmins: number;
  actorRole: Role;
  actorDeaneryId: number | null;
}) {
  const router = useRouter();
  const [view, setView] = useState<"grid" | "list">("grid");
  const [expanded, setExpanded] = useState<number[]>([]);
  const [profile, setProfile] = useState<ProfileCard | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const all = counts.ADMIN + counts.TEACHER + counts.DEAN_ADMIN;
  const adminsFull = counts.ADMIN >= maxAdmins;

  const toggle = (id: number) =>
    setExpanded((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const filters: { role: Role | "ALL"; label: string; count: number }[] = [
    { role: "ALL", label: "Все", count: all },
    ...(actorRole === "ADMIN" ? [{ role: "ADMIN" as const, label: "Администраторы", count: counts.ADMIN }] : []),
    { role: "DEAN_ADMIN", label: "Админы деканатов", count: counts.DEAN_ADMIN },
    { role: "TEACHER", label: "Преподаватели", count: counts.TEACHER },
  ];

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Все пользователи</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {total} из {all} учётных записей — аватары, контакты и почта всех, кто работает в системе.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* диалог открыт всегда, даже когда глобальных админов предел:
              администратора деканата завести ещё можно */}
          <Button
            type="button"
            variant="outline"
            onClick={() => setAddOpen(true)}
            title="Создать учётную запись администратора — глобального или для деканата"
          >
            <UserPlus data-icon="inline-start" />
            Администратор
          </Button>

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
              onOpenProfile={() => setProfile(toProfileCard(user))}
              open={profile?.id === user.id}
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
              onOpenProfile={() => setProfile(toProfileCard(user))}
              open={profile?.id === user.id}
            />
          ))}
        </div>
      )}

      <AddAdminDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        limitReached={adminsFull}
        maxAdmins={maxAdmins}
        actorRole={actorRole}
        actorDeaneryId={actorDeaneryId}
        onCreated={() => router.refresh()}
      />

      <UserProfileDialog user={profile} onClose={() => setProfile(null)} />

      <Pager page={page} pages={pages} query={{ q, ...(role !== "ALL" ? { role } : {}) }} basePath="/admin/users" />

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Sparkles className="size-3.5" />
        Кнопка в углу карточки открывает подробный профиль — всё, что человек заполнил о себе.
      </p>
    </div>
  );
}