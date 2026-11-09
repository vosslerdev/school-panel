"use client";

import { CheckCircle2, GraduationCap, Info, Layers, CalendarDays, TriangleAlert } from "lucide-react";

import type { PreviewData } from "@/components/import/shared";
import { plural } from "@/components/people-primitives";

/** Плитка метрики предпросмотра. */
export function Stat({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: number | string;
  hint?: string;
  icon: typeof CalendarDays;
}) {
  return (
    <div className="group rounded-2xl border border-border/70 bg-card p-4 transition-all duration-300 hover:border-foreground/15 hover:shadow-[0_18px_40px_-28px_rgb(15_23_42/0.45)]">
      <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        <Icon className="size-3.5" />
        {label}
      </div>
      <div className="mt-1.5 text-2xl leading-none font-semibold tracking-tight">{value}</div>
      {hint && <div className="mt-1.5 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

/** Сводка по разобранному файлу. */
export function ImportStats({ preview, importable }: { preview: PreviewData; importable: number }) {
  const withSubgroup = preview.classes.filter((c) => c.subgroup).length;
  const courses = new Set(preview.groups.map((g) => g.course).filter(Boolean)).size;
  const withTwoSubgroups = preview.groups.filter((g) => g.subgroups.length > 1).length;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat
        label="Пар разобрано"
        value={preview.total}
        hint={`${preview.groups.length} ${plural(preview.groups.length, "группа", "группы", "групп")}`}
        icon={CalendarDays}
      />
      <Stat
        label="К импорту"
        value={importable}
        hint={`${withSubgroup} — отдельными подгруппами · дубликатов ${preview.duplicates}`}
        icon={CheckCircle2}
      />
      <Stat
        label="Курсов и подгрупп"
        value={`${courses} / ${withTwoSubgroups}`}
        hint="курсов в файле / групп с двумя подгруппами"
        icon={GraduationCap}
      />
      <Stat
        label="Пропущено строк"
        value={preview.skipped_cells.length}
        hint="неучебные занятия: кураторский час и т. п."
        icon={TriangleAlert}
      />
    </div>
  );
}

/** Результат применения импорта. */
export function ImportResult({ result }: { result: NonNullable<ApplyResultLike> }) {
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-5">
        <Stat label="Занятий" value={result.created_classes} icon={CalendarDays} />
        <Stat label="Дисциплин" value={result.created_disciplines} icon={Layers} />
        <Stat label="Групп" value={result.created_groups} icon={GraduationCap} />
        <Stat label="Преподавателей" value={result.created_teachers} icon={GraduationCap} />
        <Stat label="Дубликатов" value={result.duplicates} icon={Info} />
      </div>

      {result.credentials && result.credentials.length > 0 && (
        <div className="rounded-xl border border-border/70 p-3 text-sm">
          <div className="mb-2 font-medium">
            Новые преподаватели — временные пароли показываются один раз; после входа
            преподаватель задаст свой пароль
          </div>
          <div className="grid gap-1">
            {result.credentials.map((c) => (
              <div key={c.email} className="font-mono text-xs">
                {c.name} · {c.email} · пароль {c.password}
              </div>
            ))}
          </div>
        </div>
      )}

      {result.blocked.length > 0 && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
          <div className="mb-1 font-medium text-destructive">
            Не импортировано: {result.blocked.length}{" "}
            {plural(result.blocked.length, "строка", "строки", "строк")}
          </div>
          <ul className="grid gap-1">
            {result.blocked.slice(0, 10).map((b, i) => (
              <li key={i} className="text-muted-foreground">
                {b.date} · {b.group} — {b.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

type ApplyResultLike = {
  created_classes: number;
  created_disciplines: number;
  created_teachers: number;
  created_groups: number;
  duplicates: number;
  blocked: { date: string; group: string; reason: string }[];
  credentials?: { name: string; email: string; password: string }[];
};