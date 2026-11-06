"use client";

import { Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { plural } from "@/components/people-primitives";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";

// Форма ответа groups_overview (web/lib/teacher.ts) — только нужное архиву.
interface OverviewGroup {
  id: number;
  name: string;
  year: number;
  status: "active" | "graduated";
  students: { id: number; name: string; status: "active" | "archived" }[];
}

interface Overview {
  groups: OverviewGroup[];
  absences: Record<number, number>;
}

interface GqlError {
  message: string;
}

async function tapi<T>(payload: Record<string, unknown>): Promise<{ data?: T; errors?: GqlError[] }> {
  const res = await fetch("/api/teacher", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

/** ФИО -> «Иванова А. С.»: в картотеке строки короткие. */
function shortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return name;
  return `${parts[0]} ${parts.slice(1).map((p) => `${p[0]}.`).join(" ")}`;
}

/**
 * Архив — картотека выпущенных групп (вкладка «Преподавателю»).
 * Только чтение: состав, кто восстановлен, пропуски за всё время.
 * Выпускает группу администратор на странице «Студенты».
 */
export function ArchiveTab() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let alive = true;
    void tapi<Overview>({ action: "groups_overview", include_archived: true }).then((res) => {
      if (!alive) return;
      if (res.errors) toast({ message: res.errors.map((e) => e.message).join("; "), state: "error" });
      else if (res.data) setOverview(res.data);
    });
    return () => {
      alive = false;
    };
  }, []);

  const graduated = useMemo(
    () => (overview?.groups ?? []).filter((g) => g.status === "graduated"),
    [overview],
  );

  const query = search.trim().toLowerCase();
  const groups = useMemo(() => {
    if (!query) return graduated;
    return graduated
      .map((g) => {
        if (g.name.toLowerCase().includes(query)) return g;
        const students = g.students.filter((s) => s.name.toLowerCase().includes(query));
        return students.length ? { ...g, students } : null;
      })
      .filter((g): g is OverviewGroup => g !== null);
  }, [graduated, query]);

  const totals = useMemo(() => {
    const students = graduated.flatMap((g) => g.students);
    return {
      groups: graduated.length,
      students: students.length,
      absences: students.reduce((sum, s) => sum + (overview?.absences[s.id] ?? 0), 0),
    };
  }, [graduated, overview]);

  if (overview === null) {
    return (
      <div className="grid gap-4">
        <Skeleton className="h-16 rounded-xl" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-44 rounded-xl" />
        ))}
      </div>
    );
  }

  if (graduated.length === 0) {
    return (
      <Empty className="rounded-xl border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Search className="size-7" />
          </EmptyMedia>
          <EmptyTitle>Архив пуст</EmptyTitle>
          <EmptyDescription>
            Здесь появляются выпущенные группы и их студенты. Отметки и история при выпуске
            сохраняются полностью.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Картотека закрытых дел: пропуски считаются за всё время, отметки не удаляются.
        </p>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Группа или ФИО…"
            className="h-9 w-full pr-9 pl-9 sm:w-72"
          />
          {search && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-1/2 right-1 size-7 -translate-y-1/2"
              onClick={() => setSearch("")}
              aria-label="Сбросить поиск"
            >
              <X className="size-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Итог картотеки одной строкой — как шапка леджера. */}
      <div className="ar-strip" role="group" aria-label="Итоги архива">
        <div className="ar-strip__cell">
          <span className="ar-strip__num">{totals.groups}</span>
          <span className="ar-strip__label">
            {plural(totals.groups, "выпущенная группа", "выпущенные группы", "выпущенных групп")}
          </span>
        </div>
        <div className="ar-strip__cell">
          <span className="ar-strip__num">{totals.students}</span>
          <span className="ar-strip__label">
            {plural(totals.students, "студент в картотеке", "студента в картотеке", "студентов в картотеке")}
          </span>
        </div>
        <div className="ar-strip__cell">
          <span className="ar-strip__num">{totals.absences}</span>
          <span className="ar-strip__label">пропусков за всё время</span>
        </div>
      </div>

      {groups.length === 0 ? (
        <Empty className="rounded-xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Search className="size-7" />
            </EmptyMedia>
            <EmptyTitle>Ничего не нашлось</EmptyTitle>
            <EmptyDescription>В архиве нет совпадений по запросу</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        groups.map((group, index) => {
          const absences = group.students.reduce((sum, s) => sum + (overview.absences[s.id] ?? 0), 0);
          const restored = group.students.filter((s) => s.status === "active").length;
          return (
            <article key={group.id} className="ar-card" style={{ animationDelay: `${Math.min(index, 9) * 60}ms` }}>
              <header className="ar-card__head">
                <div className="min-w-0">
                  <p className="ar-card__num">
                    {String(index + 1).padStart(2, "0")} · набор {group.year}
                  </p>
                  <h2 className="ar-card__name">{group.name}</h2>
                  <p className="ar-card__meta">
                    <span>
                      {group.students.length} {plural(group.students.length, "студент", "студента", "студентов")}
                    </span>
                    <span>
                      {absences} {plural(absences, "пропуск", "пропуска", "пропусков")}
                    </span>
                    {restored > 0 && (
                      <span>
                        {restored} {plural(restored, "восстановлен", "восстановлено", "восстановлено")}
                      </span>
                    )}
                  </p>
                </div>
                <span className="ar-stamp" aria-label="Группа выпущена">
                  Выпущена
                </span>
              </header>
              <div className="ar-list">
                {group.students.map((student) => {
                  const count = overview.absences[student.id] ?? 0;
                  return (
                    <div key={student.id} className="ar-list__row">
                      <span className="ar-list__name" title={student.name}>
                        {shortName(student.name)}
                      </span>
                      {student.status === "active" && <span className="ar-list__tag">в работе</span>}
                      <span
                        className={`ar-list__num ${count === 0 ? "ar-list__num--calm" : count >= 10 ? "ar-list__num--hot" : ""}`}
                      >
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}
