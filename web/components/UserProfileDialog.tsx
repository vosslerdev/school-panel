"use client";

import type { LucideIcon } from "lucide-react";
import {
  Award,
  Briefcase,
  Building2,
  Contact,
  Gift,
  GraduationCap,
  Info,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  UserRound,
  UserRoundCog,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PersonAvatar, ROLE_LABEL, RoleBadge, tintFor } from "@/components/people-primitives";
import type { ProfileCard } from "@/lib/teacher";

// Подробная визитка человека: всё, что он сам про себя заполнил в разделе
// «Профиль» (аватар, контакты, работа, «о себе», подарки), плюс то, что завёл
// администратор (кафедра, руководитель). Только чтение, без действий.
// Открывается администратору из правого верхнего угла карточки на странице
// «Все пользователи» и преподавателю — кликом по карточке коллеги на
// «Мои коллеги». Почта у преподавателя скрыта (`email === null`): она лежит
// в `app_user`, куда у роли TEACHER нет доступа, — поэтому в визитке не
// показывается ни поле, ни кнопка «Написать».

/** Плитка одного поля профиля; пустое значение не рисуем. */
function Field({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: LucideIcon;
  label: string;
  value: string | null;
  href?: string;
}) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-border/60 bg-card px-3 py-2.5">
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0">
        <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
        {href ? (
          <a href={href} className="block truncate text-sm font-medium underline-offset-4 hover:underline">
            {value}
          </a>
        ) : (
          <div className="text-sm font-medium break-words">{value}</div>
        )}
      </div>
    </div>
  );
}

function Section({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-2.5">
      <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <Icon className="size-3.5" />
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Заглушка для незаполненного поля — модуль остаётся полноценным и без него. */
function Blank({ hint }: { hint: string }) {
  return (
    <p className="rounded-xl border border-dashed border-border/70 px-4 py-3 text-sm text-muted-foreground">
      {hint}
    </p>
  );
}

export function UserProfileDialog({
  user,
  onClose,
}: {
  user: ProfileCard | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={user !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        {user && (
          <>
            {/* шапка: аватар, ФИО, должность и роль на цветной подложке */}
            <div
              className={`relative shrink-0 bg-gradient-to-br ${tintFor(user.id)} via-background to-background px-6 pt-7 pb-6`}
            >
              <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-sky-500 via-violet-500 to-emerald-500" />
              <div className="flex flex-col items-center gap-3 text-center">
                <PersonAvatar
                  id={user.id}
                  name={user.name}
                  avatar={user.avatar}
                  fallback={user.email ?? undefined}
                  className="size-24"
                  initialsClassName="text-3xl"
                />
                <DialogHeader className="items-center gap-1.5 text-center">
                  <DialogTitle className="text-lg leading-tight font-semibold tracking-tight break-words">
                    {user.name}
                  </DialogTitle>
                  <DialogDescription>{subtitleOf(user)}</DialogDescription>
                </DialogHeader>
                <ProfileBadges user={user} />
              </div>
            </div>

            <div className="grid gap-5 overflow-y-auto px-6 py-5">
              <Section icon={Contact} title="Контакты и работа">
                <div className="grid gap-2 sm:grid-cols-2">
                  {user.email && (
                    <Field icon={Mail} label="Почта" value={user.email} href={`mailto:${user.email}`} />
                  )}
                  <Field
                    icon={Phone}
                    label="Телефон"
                    value={user.phone}
                    href={user.phone ? `tel:${user.phone.replace(/[^\d+]/g, "")}` : undefined}
                  />
                  <Field icon={Briefcase} label="Должность" value={user.position} />
                  <Field icon={Award} label="Учёная степень, звание" value={credentialsOf(user)} />
                  <Field icon={Building2} label="Кафедра" value={user.place} />
                  <Field icon={MapPin} label="Кабинет" value={user.office ? `каб. ${user.office}` : null} />
                  <Field icon={UserRoundCog} label="Непосредственный руководитель" value={user.superior} />
                </div>
              </Section>

              <Section icon={UserRound} title="О себе">
                {user.bio ? (
                  <p className="rounded-xl border border-border/60 bg-card px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-pretty">
                    {user.bio}
                  </p>
                ) : (
                  <Blank hint="Поле «О себе» не заполнено" />
                )}
              </Section>

              <Section icon={Sparkles} title="Любит в подарок">
                {user.giftPrefs ? (
                  <div className="flex items-start gap-2.5 rounded-xl bg-muted/70 px-4 py-3 text-sm">
                    <Gift className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <span className="whitespace-pre-wrap text-pretty">{user.giftPrefs}</span>
                  </div>
                ) : (
                  <Blank hint="Пожелания к подаркам не заполнены" />
                )}
              </Section>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-muted/40 px-6 py-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Info className="size-3.5" />
                Профиль заполняет сам человек в разделе «Профиль»
              </p>
              <div className="flex items-center gap-2">
                {user.email && (
                  <Button asChild variant="outline" size="sm">
                    <a href={`mailto:${user.email}`}>
                      <Mail className="size-3.5" />
                      Написать
                    </a>
                  </Button>
                )}
                <Button type="button" size="sm" onClick={onClose}>
                  Закрыть
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ProfileBadges({ user }: { user: ProfileCard }) {
  const credentials = credentialsOf(user);
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      {/* плашка роли нужна, только если её не повторяет подпись под ФИО */}
      {subtitleOf(user).toLowerCase() !== ROLE_LABEL[user.kind] && <RoleBadge role={user.kind} />}
      {credentials && (
        <Badge variant="outline" className="gap-1 border-foreground/20 text-[10px]">
          <GraduationCap className="size-3" />
          {credentials}
        </Badge>
      )}
    </div>
  );
}

/** Подпись под ФИО: должность, иначе кафедра, иначе деканат (DEAN_ADMIN),
 *  иначе роль. Пустая строка из БД пропускается — иначе подпись была бы пустой. */
function subtitleOf(user: ProfileCard): string {
  return [user.position, user.place, user.deanery].find((v) => !!v) ?? ROLE_LABEL[user.kind];
}

function credentialsOf(user: ProfileCard): string | null {
  return [user.academicDegree, user.academicTitle].filter(Boolean).join(", ") || null;
}