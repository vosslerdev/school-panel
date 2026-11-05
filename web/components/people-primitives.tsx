"use client";

import type { LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { Role } from "@/lib/jwt";

// Общие «людские» примитивы для страниц-справочников (коллеги, все
// пользователи, студенты, кураторство). Один источник правды для внешнего вида:
// кольцо аватара, инициалы и контактные пилюли везде одинаковые.

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "администратор",
  TEACHER: "преподаватель",
  DEAN_ADMIN: "администратор деканата",
};

/** Роль человека на карточке: администратора отличаем плотной плашкой. */
export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  const label = role === "ADMIN" ? "админ" : role === "DEAN_ADMIN" ? "админ деканата" : "преподаватель";
  return (
    <Badge variant={role === "TEACHER" ? "secondary" : "default"} className={`text-[10px] ${className ?? ""}`}>
      {label}
    </Badge>
  );
}

/** Градиенты колец: цвет выбирается по id, чтобы список не был стеной
 *  одинаковых серых кружков. */
const TINTS = [
  "from-sky-500/25",
  "from-violet-500/25",
  "from-emerald-500/25",
  "from-amber-500/25",
  "from-rose-500/25",
  "from-cyan-500/25",
];

export function tintFor(id: number): string {
  return TINTS[Math.abs(id) % TINTS.length];
}

export function initialsOf(name: string, fallback = ""): string {
  const source = name.trim() || fallback;
  return source
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/** Аватар: объект из S3 или инициалы в градиентном кольце. */
export function PersonAvatar({
  id,
  name,
  avatar,
  className = "size-16",
  initialsClassName = "text-sm",
  fallback,
}: {
  id: number;
  name: string;
  avatar?: string | null;
  className?: string;
  /** кегль инициалов — в большом аватаре визитки они должны быть крупнее */
  initialsClassName?: string;
  fallback?: string;
}) {
  return (
    <div className={`relative shrink-0 ${className}`}>
      <div
        className={`absolute inset-0 rounded-full bg-gradient-to-br ${tintFor(id)} p-px ring-1 ring-black/5 dark:ring-white/10`}
      />
      {avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatar} alt={name} className="relative size-full rounded-full object-cover" />
      ) : (
        <span
          className={`absolute inset-0 grid place-items-center rounded-full bg-muted font-semibold text-muted-foreground ${initialsClassName}`}
        >
          {initialsOf(name, fallback)}
        </span>
      )}
    </div>
  );
}

/** Кружок с инициалами без фото — для студентов (фото у них нет).
 *  square — вариант для канвы дашбордов: квадрат r10 на приглушённом
 *  треке вместо цветного градиента (как аватары коллег и профиля). */
export function PersonMonogram({
  id,
  name,
  className = "size-12 text-sm",
  square = false,
}: {
  id: number;
  name: string;
  className?: string;
  square?: boolean;
}) {
  const tone = square
    ? "rounded-[10px] bg-muted text-muted-foreground"
    : `rounded-full bg-gradient-to-br ${tintFor(id)}`;
  return (
    <span className={`grid shrink-0 place-items-center font-semibold ${tone} ${className}`}>
      {initialsOf(name)}
    </span>
  );
}

/** Пилюля-действие или пилюля-метка: кликается, но не кричит цветом. */
export function PersonChip({
  icon: Icon,
  children,
  href,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
  href?: string;
}) {
  const className =
    "inline-flex max-w-full items-center gap-1.5 rounded-full border bg-background/60 px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground";
  if (href) {
    return (
      <a href={href} className={className}>
        <Icon className="size-3.5 shrink-0" />
        <span className="truncate">{children}</span>
      </a>
    );
  }
  return (
    <span className={className}>
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate">{children}</span>
    </span>
  );
}

/** Русские склонения: 1 студент, 2 студента, 5 студентов. */
export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}

/** Верхняя кромка карточки: тонкая градиентная полоса на hover. */
export const CARD_HAIRLINE =
  "absolute inset-x-0 top-0 h-0.5 scale-x-0 bg-gradient-to-r from-sky-500 via-violet-500 to-emerald-500 transition-transform duration-300 group-hover:scale-x-100 motion-reduce:transition-none";

/** Общая карточка человека: подъём, тень, каскадное появление. */
export const PERSON_CARD = `group animate-in fade-in slide-in-from-bottom-2 fill-mode-both motion-reduce:animate-none relative overflow-hidden rounded-2xl border-border/70 transition-all duration-300 ease-out hover:-translate-y-1 hover:border-foreground/15 hover:shadow-[0_18px_40px_-24px_rgb(15_23_42/0.45)] motion-reduce:hover:translate-y-0`;