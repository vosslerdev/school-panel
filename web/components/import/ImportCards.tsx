"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { GroupInfo, MissingTeacher, SplitInfo, SkippedCell } from "@/components/import/shared";
import { plural } from "@/components/people-primitives";

/** Состав файла: группы с курсом и числом подгрупп. */
export function GroupsCard({
  title,
  faculty,
  form,
  years,
  groups,
}: {
  title: string;
  faculty: string;
  form: string;
  years: number[];
  groups: GroupInfo[];
}) {
  return (
    <Card className="rounded-2xl border-border/70">
      <CardHeader className="pb-3">
        <CardTitle className="text-base tracking-tight">{title || "Предпросмотр"}</CardTitle>
        <CardDescription>
          {[faculty, form, years.length ? `${years[0]}–${years.at(-1)}` : ""]
            .filter(Boolean)
            .join(" · ")}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2">
        <div className="flex flex-wrap gap-1.5">
          {groups.map((g) => (
            <Badge key={g.name} variant="outline" className="gap-1.5 font-normal">
              {g.name}
              <span className="text-muted-foreground">{g.course}</span>
              {g.subgroups.length > 1 && (
                <span className="text-muted-foreground">· {g.subgroups.length} подгр.</span>
              )}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/** Слоты, где подгруппы группы ведут разные занятия. */
export function SplitsCard({ splits }: { splits: SplitInfo[] }) {
  if (splits.length === 0) return null;
  return (
    <Card className="rounded-2xl border-border/70">
      <CardHeader className="pb-3">
        <CardTitle className="text-base tracking-tight">Подгруппы ведут разные занятия</CardTitle>
        <CardDescription>
          Подгруппы расходятся по предмету, преподавателю или аудитории — импортируем каждую своей
          парой ({splits.length} {plural(splits.length, "слот", "слота", "слотов")}). В календаре они
          отображаются одной ячейкой.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2">
        {splits.slice(0, 12).map((s, i) => (
          <div key={i} className="rounded-xl border border-border/70 p-3 text-sm transition-colors hover:bg-accent/30">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{s.group_name}</Badge>
              <span className="text-muted-foreground">
                {s.date} · {s.time_start}
              </span>
            </div>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {s.variants.map((v) => (
                <div key={v.subgroup} className="rounded-lg bg-muted/60 p-2.5">
                  <div className="text-xs font-medium">{v.subgroup}</div>
                  <div className="truncate">
                    {v.discipline_name} <span className="text-muted-foreground">({v.kind})</span>
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {v.teacher_name || "преподаватель не указан"}
                    {v.room ? ` · ауд. ${v.room}` : ""}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {splits.length > 12 && (
          <p className="text-xs text-muted-foreground">
            …и ещё {splits.length - 12} — полный список в таблице ниже
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/** Преподаватели из файла, которых нет в базе: можно добавить при импорте. */
export function MissingTeachersCard({
  missing,
  decisions,
  onToggle,
  onEmail,
}: {
  missing: MissingTeacher[];
  decisions: Record<string, { checked: boolean; email: string }>;
  onToggle: (name: string, checked: boolean) => void;
  onEmail: (name: string, email: string) => void;
}) {
  if (missing.length === 0) return null;
  return (
    <Card className="rounded-2xl border-border/70">
      <CardHeader className="pb-3">
        <CardTitle className="text-base tracking-tight">Преподаватели не найдены</CardTitle>
        <CardDescription>
          Отметьте — добавим с именем как в файле («Фамилия И. О.»), полное ФИО можно поправить позже
          в разделе «Преподаватели». Почта предложена автоматически — можно поменять. Учётная запись
          без пароля: вход преподавателя — по ключу.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {missing.map((m) => (
          <div key={m.name} className="flex flex-wrap items-center gap-3">
            <Switch
              checked={decisions[m.name]?.checked ?? false}
              onCheckedChange={(checked) => onToggle(m.name, checked)}
              aria-label={`Добавить преподавателя ${m.name}`}
            />
            <Label className="min-w-56 font-medium">
              {m.name}{" "}
              <span className="text-xs font-normal text-muted-foreground">— пар: {m.classes}</span>
            </Label>
            {decisions[m.name]?.checked && (
              <Input
                className="max-w-xs"
                placeholder="почта, домен подставится"
                value={decisions[m.name]?.email ?? ""}
                onChange={(e) => onEmail(m.name, e.target.value)}
              />
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

/** Неучебные строки: кураторские часы, установочные конференции и прочее. */
export function SkippedCard({ skipped }: { skipped: SkippedCell[] }) {
  if (skipped.length === 0) return null;
  const unique = [...new Map(skipped.map((s) => [s.value, s])).values()];
  return (
    <Card className="rounded-2xl border-border/70">
      <CardHeader className="pb-3">
        <CardTitle className="text-base tracking-tight">Не импортируется</CardTitle>
        <CardDescription>
          Строки без вида занятия в скобках — кураторские часы, установочные конференции и прочие
          неучебные события.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-1.5">
        {unique.map((s) => (
          <Badge key={s.value} variant="outline" className="gap-1.5 font-normal">
            {s.value}
            <span className="text-muted-foreground">{s.group_name}</span>
          </Badge>
        ))}
      </CardContent>
    </Card>
  );
}