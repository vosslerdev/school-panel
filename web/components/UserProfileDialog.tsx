"use client";

import type { LucideIcon } from "lucide-react";
import {
  Award,
  Briefcase,
  Building2,
  Contact,
  Gift,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  UserRound,
  UserRoundCog,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PersonAvatar, ROLE_LABEL, RoleBadge } from "@/components/people-primitives";
import type { ProfileCard } from "@/lib/teacher";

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
    <div className="flex min-w-0 items-start gap-2.5 py-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">{label}</div>
        {href ? (
          <a href={href} className="block text-sm font-medium break-words underline-offset-4 hover:underline">
            {value}
          </a>
        ) : (
          <div className="text-sm leading-relaxed font-medium break-words">{value}</div>
        )}
      </div>
    </div>
  );
}

function Section({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-1.5">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold">
        <Icon className="size-4 text-muted-foreground" />
        {title}
      </h3>
      {children}
    </section>
  );
}

function Blank({ hint }: { hint: string }) {
  return <p className="py-1 text-sm text-muted-foreground">{hint}</p>;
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
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        {user && (
          <>
            <div className="shrink-0 border-b px-5 py-5 pr-12 sm:px-6">
              <div className="flex items-center gap-4">
                <PersonAvatar
                  id={user.id}
                  name={user.name}
                  avatar={user.avatar}
                  fallback={user.email ?? undefined}
                  className="size-16"
                  initialsClassName="text-xl"
                />
                <DialogHeader className="min-w-0 gap-1.5 text-left">
                  <DialogTitle className="text-xl leading-tight font-semibold tracking-tight break-words">
                    {user.name}
                  </DialogTitle>
                  <DialogDescription className="leading-relaxed text-pretty">
                    {subtitleOf(user)}
                  </DialogDescription>
                  {subtitleOf(user).toLowerCase() !== ROLE_LABEL[user.kind] && (
                    <div className="pt-0.5"><RoleBadge role={user.kind} /></div>
                  )}
                </DialogHeader>
              </div>
            </div>

            <div className="grid gap-6 overflow-y-auto px-5 py-5 sm:px-6">
              <Section icon={Contact} title="Контакты и работа">
                <div className="grid gap-x-5 sm:grid-cols-2">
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
                  <Field icon={UserRoundCog} label="Руководитель" value={user.superior} />
                </div>
              </Section>

              <Section icon={UserRound} title="О себе">
                {user.bio ? (
                  <p className="max-w-[65ch] text-sm leading-relaxed whitespace-pre-wrap text-pretty">
                    {user.bio}
                  </p>
                ) : (
                  <Blank hint="Поле «О себе» не заполнено" />
                )}
              </Section>

              <Section icon={Sparkles} title="Любит в подарок">
                {user.giftPrefs ? (
                  <div className="flex items-start gap-2.5 text-sm">
                    <Gift className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <span className="leading-relaxed whitespace-pre-wrap text-pretty">{user.giftPrefs}</span>
                  </div>
                ) : (
                  <Blank hint="Пожелания к подаркам не заполнены" />
                )}
              </Section>
            </div>

            {user.email && (
              <div className="flex shrink-0 justify-end border-t bg-muted/30 px-5 py-3 sm:px-6">
                <Button asChild variant="outline" size="sm">
                  <a href={`mailto:${user.email}`}>
                    <Mail className="size-3.5" />
                    Написать
                  </a>
                </Button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function subtitleOf(user: ProfileCard): string {
  return [user.position, user.place, user.deanery].find((value) => !!value) ?? ROLE_LABEL[user.kind];
}

function credentialsOf(user: ProfileCard): string | null {
  return [user.academicDegree, user.academicTitle].filter(Boolean).join(", ") || null;
}
