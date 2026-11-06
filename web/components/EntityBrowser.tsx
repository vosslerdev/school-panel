"use client";

import { ChevronLeft, ChevronRight, Copy, ListPlus, Pencil, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BulkStudentsDialog, StudentOverview, type StudentStats } from "@/components/StudentRosterTools";
import { toast } from "@/components/ui/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup, ButtonGroupText } from "@/components/ui/button-group";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ENTITIES,
  EntityKey,
  FieldConfig,
  ListResult,
  Option,
  PAGE_SIZE,
  relName,
  Row,
} from "@/lib/entities";
import { COMPANY_EMAIL_SUFFIX, withCompanyDomain } from "@/lib/company";
import { prepareEmail, validateEntityData } from "@/lib/validation";

interface GqlError {
  message: string;
}

interface ApiResponse<T> {
  data?: T;
  errors?: GqlError[];
  generatedPassword?: string;
}

async function api<T>(entity: string, payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch(`/api/entities/${entity}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

type FormValues = Record<string, string>;

const NONE = "__none__";
const ALL = "__all__";

interface DisciplineTeacherValue {
  teacher_id: string;
  teaches_lab: boolean;
}

interface DisciplineAssignment {
  teacher_id: number;
  teaches_lab: boolean;
  teacher: { id: number; name: string };
}

function disciplineAssignments(row: Row): DisciplineAssignment[] {
  return Array.isArray(row.teacher_assignments) ? (row.teacher_assignments as DisciplineAssignment[]) : [];
}

// Мягкая палитра «аватаров» строк: индекс — хеш названия, поэтому цвет
// стабилен между рендерами; фон с /15 читаем и в тёмной теме.
const ROW_ACCENT = [
  "bg-red-500/15 text-red-600 dark:text-red-400",
  "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  "bg-teal-500/15 text-teal-600 dark:text-teal-400",
  "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400",
] as const;

function rowAccent(seed: string): string {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) % 9973;
  return ROW_ACCENT[hash % ROW_ACCENT.length];
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "—";
  return (words[0][0] + (words[1]?.[0] ?? "")).toUpperCase();
}

// Вторая строка под названием: первая связь (группа/деканат/кафедра)
// плюс краткое текстовое поле — например «ИВТ-21 · ауд. 214».
function rowSubtitle(cfg: (typeof ENTITIES)[EntityKey], row: Row): string {
  if (cfg.key === "student") return "";
  const parts: string[] = [];
  const ref = cfg.fields.find((f) => f.type === "select" && f.refEntity);
  if (ref?.refEntity) {
    const v = row[relName(ref)];
    if (v && typeof v === "object") {
      const label = String(
        (v as Record<string, unknown>)[ENTITIES[ref.refEntity].labelField] ?? "",
      );
      if (label) parts.push(label);
    }
  }
  for (const f of cfg.fields) {
    if (parts.length >= 2) break;
    if (f.name === cfg.labelField || f.type === "select" || f.type === "enum") continue;
    const v = row[f.name];
    if (v === null || v === undefined || v === "") continue;
    parts.push(String(v));
  }
  return parts.join(" · ");
}

export function EntityBrowser({ entity }: { entity: EntityKey }) {
  const cfg = ENTITIES[entity];

  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");

  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [filters, setFilters] = useState<FormValues>({});
  const [page, setPage] = useState(0);

  const [editing, setEditing] = useState<Row | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormValues>({});
  const [disciplineTeachers, setDisciplineTeachers] = useState<DisciplineTeacherValue[]>([]);
  const [formError, setFormError] = useState("");
  const [issued, setIssued] = useState<{ email: string; password: string; teacher: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const [options, setOptions] = useState<Record<string, Option[]>>({});
  const [studentStats, setStudentStats] = useState<StudentStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(entity === "student");
  const [statsError, setStatsError] = useState("");
  const [bulkCreating, setBulkCreating] = useState(false);

  const loadOptions = useCallback(
    async (ref: EntityKey) => {
      setOptions((prev) => ({ ...prev, [ref]: prev[ref] ?? [] }));
      const res = await api<{ items: Option[] }>(entity, { action: "options", ref });
      if (res.data) setOptions((prev) => ({ ...prev, [ref]: res.data!.items }));
    },
    [entity],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setListError("");
    const res = await api<ListResult>(entity, {
      action: "list",
      search: appliedSearch,
      page,
      filters,
    });
    if (res.errors) {
      setListError(res.errors.map((e) => e.message).join("; "));
      setRows([]);
      setTotal(0);
    } else if (res.data) {
      setRows(res.data.items);
      setTotal(res.data.total);
    }
    setLoading(false);
  }, [entity, appliedSearch, page, filters]);

  const loadStudentStats = useCallback(async () => {
    if (entity !== "student") return;
    setStatsLoading(true);
    setStatsError("");
    const res = await api<StudentStats>(entity, { action: "student_stats" });
    if (res.errors) {
      setStatsError(res.errors.map((e) => e.message).join("; "));
    } else if (res.data) {
      setStudentStats(res.data);
    }
    setStatsLoading(false);
  }, [entity]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadStudentStats();
  }, [loadStudentStats]);

  useEffect(() => {
    if (entity !== "student") return;
    const timer = window.setTimeout(() => {
      setPage(0);
      setAppliedSearch(search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [entity, search]);

  useEffect(() => {
    const refs = new Set<EntityKey>();
    for (const f of cfg.fields) if (f.refEntity) refs.add(f.refEntity);
    for (const f of cfg.filters ?? []) if (f.refEntity) refs.add(f.refEntity);
    refs.forEach((ref) => void loadOptions(ref));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entity]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const openCreate = () => {
    setEditing(null);
    setCreating(true);
    setFormError("");
    // enum-поля получают первый вариант сразу: NOT NULL колонки не принимают пустую строку
    const defaults: FormValues = {};
    for (const f of cfg.fields) {
      if (f.type === "enum") defaults[f.name] = f.options?.[0]?.value ?? "";
    }
    setForm(defaults);
    setDisciplineTeachers(entity === "discipline" ? [{ teacher_id: "", teaches_lab: false }] : []);
  };

  const openEdit = (row: Row) => {
    setCreating(false);
    setEditing(row);
    setFormError("");
    const values: FormValues = {};
    for (const f of cfg.fields) {
      const v = f.type === "select" ? row[relName(f)] : row[f.name];
      if (f.type === "select") {
        values[f.name] =
          v && typeof v === "object" ? String((v as { id: number }).id) : NONE;
      } else {
        values[f.name] = v === null || v === undefined ? "" : String(v);
      }
    }
    setForm(values);
    if (entity === "discipline") {
      const assigned = disciplineAssignments(row);
      const primary = row.teacher && typeof row.teacher === "object" ? (row.teacher as { id: number }).id : null;
      setDisciplineTeachers(
        assigned.length
          ? assigned.map((a) => ({ teacher_id: String(a.teacher_id), teaches_lab: a.teaches_lab }))
          : primary
            ? [{ teacher_id: String(primary), teaches_lab: false }]
            : [],
      );
    }
  };

  const closeForm = () => {
    setCreating(false);
    setEditing(null);
    setForm({});
    setDisciplineTeachers([]);
    setFormError("");
  };

  const save = async () => {
    if (!creating && !editing) return;
    setSaving(true);
    setFormError("");

    const selectedTeachers = disciplineTeachers.filter((a) => a.teacher_id && a.teacher_id !== NONE);
    const effectiveForm = entity === "discipline"
      ? { ...form, teacher_id: selectedTeachers[0]?.teacher_id ?? "" }
      : form;
    // Проверки те же, что на сервере (lib/validation): клиентский вариант
    // подсказывает ошибку сразу, серверный не даёт обойти её прямым запросом.
    const problems: string[] = validateEntityData(cfg, effectiveForm);
    if (entity === "discipline" && new Set(selectedTeachers.map((a) => a.teacher_id)).size !== selectedTeachers.length) {
      problems.push("Один преподаватель не может быть добавлен дважды");
    }
    if (creating && cfg.userLinked) {
      const prepared = prepareEmail(form.email ?? "");
      if ("error" in prepared) problems.push(prepared.error);
    }
    if (problems.length > 0) {
      setFormError(problems[0]);
      setSaving(false);
      return;
    }

    // Домен компании дописывается на клиенте, чтобы в БД и в списке
    // адреса выглядели одинаково.
    const data: FormValues = cfg.userLinked && creating
      ? { ...effectiveForm, email: withCompanyDomain(effectiveForm.email ?? "") }
      : effectiveForm;
    const teacherPayload = entity === "discipline"
      ? { teachers: selectedTeachers.map((a) => ({ teacher_id: Number(a.teacher_id), teaches_lab: a.teaches_lab })) }
      : {};
    const payload = creating
      ? { action: "create", data, ...teacherPayload }
      : { action: "update", id: editing!.id, data, ...teacherPayload };
    const res = await api<{ generatedPassword?: string }>(entity, payload);
    setSaving(false);
    if (res.errors) {
      setFormError(res.errors.map((e) => e.message).join("; "));
      return;
    }

    // Временный пароль показывается один раз: преподаватель входит с ним
    // и сразу задает свой пароль (обязательное окно после входа).
    if (creating && cfg.userLinked && res.generatedPassword) {
      setIssued({
        password: res.generatedPassword,
        email: String(form.email ?? ""),
        teacher: String(form.name ?? ""),
      });
    }

    toast({ message: creating ? "Запись создана" : "Изменения сохранены", state: "success" });
    closeForm();
    void load();
    void loadStudentStats();
  };

  const remove = async (row: Row) => {
    const label = String(row[cfg.labelField] ?? `#${row.id}`);
    if (!window.confirm(`Удалить «${label}»?`)) return;
    setListError("");
    const res = await api(entity, { action: "delete", id: row.id });
    if (res.errors) {
      toast({ message: "Не удалось удалить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      setListError(res.errors.map((e) => e.message).join("; "));
      return;
    }
    toast({ message: `«${label}» удалено`, state: "success" });
    void load();
    void loadStudentStats();
  };

  const cellValue = useCallback(
    (f: FieldConfig, row: Row): string => {
      if (f.type === "enum") {
        const v = String(row[f.name] ?? "");
        return f.options?.find((o) => o.value === v)?.label ?? "—";
      }
      if (f.type === "select") {
        const v = row[relName(f)];
        if (!v || typeof v !== "object") return "—";
        const obj = v as Record<string, unknown>;
        return String(obj[ENTITIES[f.refEntity!].labelField] ?? "—");
      }
      const v = row[f.name];
      if (v === null || v === undefined || v === "") return "—";
      return String(v);
    },
    [],
  );

  const optionsFor = useMemo(
    () => (f: FieldConfig) => {
      const items = options[f.refEntity!] ?? [];
      if (f.refEntity !== "discipline") return items;
      return items.map((o) => {
        const row = o as Option & Row;
        const teachers = disciplineAssignments(row).map((a) => a.teacher.name).join(", ");
        const group = row.group && typeof row.group === "object"
          ? String((row.group as { name?: string }).name ?? "")
          : "";
        const context = [group, teachers].filter(Boolean).join(" · ");
        return { ...o, label: context ? `${o.label} · ${context}` : o.label };
      });
    },
    [options],
  );

  return (
    <section className="grid gap-5">
      <header className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-xl font-semibold">{cfg.label}</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {entity === "student" && (appliedSearch || Object.values(filters).some(Boolean)) ? "Найдено" : "Всего записей"}: {total}
          </p>
        </div>
        <div className="flex-1" />
        <form
          className={entity === "student" ? "flex min-w-0 flex-1 gap-2 sm:flex-none" : "flex gap-2"}
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setAppliedSearch(search.trim());
          }}
        >
          <div className={`relative ${entity === "student" ? "w-full sm:w-72" : ""}`}>
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className={`${entity === "student" ? "w-full pr-8" : "w-56"} pl-8`}
              placeholder={entity === "student" ? "ФИО, группа или телефон" : "Поиск…"}
              aria-label={entity === "student" ? "Поиск студентов" : "Поиск"}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {entity === "student" && search && (
              <button
                type="button"
                aria-label="Очистить поиск"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => setSearch("")}
              >
                <X className="size-4" />
              </button>
            )}
          </div>
          {entity !== "student" && (
            <Button type="submit" variant="outline">
              Найти
            </Button>
          )}
        </form>
        {entity === "student" ? (
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={openCreate}>
              <Plus data-icon="inline-start" />
              Одного
            </Button>
            <Button type="button" onClick={() => setBulkCreating(true)}>
              <ListPlus data-icon="inline-start" />
              Добавить списком
            </Button>
          </div>
        ) : (
          <Button type="button" onClick={openCreate}>
            <Plus data-icon="inline-start" />
            Добавить
          </Button>
        )}
      </header>

      {entity === "student" && (
        <StudentOverview
          stats={studentStats}
          loading={statsLoading}
          error={statsError}
          selectedGroupId={filters.group_id ?? ""}
          onRetry={() => void loadStudentStats()}
          onRefresh={() => {
            void loadStudentStats();
            void load();
          }}
          onSelectGroup={(groupId) => {
            setPage(0);
            setSearch("");
            setAppliedSearch("");
            setFilters((prev) => ({ ...prev, group_id: groupId, status: "" }));
          }}
        />
      )}

      {(cfg.filters?.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          {(cfg.filters ?? []).map((flt) => (
            <div key={flt.name} className="grid gap-1">
              <Label className="text-xs text-muted-foreground">{flt.label}</Label>
              <Select
                value={filters[flt.name] || ALL}
                onValueChange={(v) => {
                  setPage(0);
                  setFilters((prev) => ({ ...prev, [flt.name]: v === ALL ? "" : v }));
                }}
              >
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>все</SelectItem>
                  {(flt.options ?? []).map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                  {!flt.options &&
                    optionsFor({
                      name: flt.name,
                      label: flt.label,
                      type: "select",
                      ...(flt.refEntity ? { refEntity: flt.refEntity } : {}),
                    }).map((o) => (
                      <SelectItem key={o.id} value={String(o.id)}>
                        {o.label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          ))}
          {(Object.values(filters).some(Boolean) || appliedSearch) && (
            <Button
              variant="ghost"
              size="sm"
              type="button"
              className="mt-4 self-start"
              onClick={() => {
                setSearch("");
                setAppliedSearch("");
                setFilters({});
                setPage(0);
              }}
            >
              <RotateCcw data-icon="inline-start" />
              Сбросить
            </Button>
          )}
        </div>
      )}

      {listError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {listError}
        </div>
      )}

      <Card className="max-h-[calc(100vh-14rem)] overflow-x-auto overflow-y-auto py-0">
        <Table>
          <TableHeader>
            <TableRow>
              {cfg.fields.map((f) => (
                <TableHead key={f.name} className="sticky top-0 z-10 bg-background">
                  {f.label}
                </TableHead>
              ))}
              {cfg.userLinked && (
                <TableHead className="sticky top-0 z-10 bg-background">Учётная запись</TableHead>
              )}
              <TableHead className="sticky top-0 z-10 bg-background w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: cfg.fields.length + 2 + (cfg.userLinked ? 1 : 0) }).map(
                    (_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ),
                  )}
                </TableRow>
              ))
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={cfg.fields.length + 2 + (cfg.userLinked ? 1 : 0)} className="p-0">
                  <Empty className="border-0">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Search />
                      </EmptyMedia>
                      <EmptyTitle>Нет данных</EmptyTitle>
                      <EmptyDescription>
                        {appliedSearch || Object.values(filters).some(Boolean)
                          ? "По текущему фильтру ничего не найдено"
                          : `В разделе «${cfg.label}» пока нет записей`}
                      </EmptyDescription>
                    </EmptyHeader>
                    <Button
                      variant="default"
                      size="sm"
                      type="button"
                      onClick={openCreate}
                      className="mt-4"
                    >
                      <Plus data-icon="inline-start" />
                      Добавить
                    </Button>
                  </Empty>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => {
                  const primary = String(row[cfg.labelField] ?? "");
                  const subtitle = rowSubtitle(cfg, row);
                  return (
                    <TableRow key={row.id} className="group">
                      {cfg.fields.map((f) =>
                        f.name === cfg.labelField ? (
                          <TableCell key={f.name} className="max-w-80">
                            <div className="flex items-center gap-3">
                              <span
                                className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${rowAccent(primary)}`}
                                aria-hidden
                              >
                                {initials(primary)}
                              </span>
                              <div className="min-w-0">
                                <div className="truncate font-medium">{primary}</div>
                                {subtitle && (
                                  <div className="truncate text-xs text-muted-foreground">
                                    {subtitle}
                                  </div>
                                )}
                              </div>
                            </div>
                          </TableCell>
                        ) : entity === "discipline" && f.name === "teacher_id" ? (
                          <TableCell key={f.name}>
                            <div className="grid gap-1.5">
                              {disciplineAssignments(row).length
                                ? disciplineAssignments(row).map((a) => (
                                    <div key={a.teacher_id} className="flex flex-wrap items-center gap-2">
                                      <span>{a.teacher.name}</span>
                                      {a.teaches_lab && <Badge variant="secondary">Лаб</Badge>}
                                    </div>
                                  ))
                                : cellValue(f, row)}
                            </div>
                          </TableCell>
                        ) : (
                          <TableCell key={f.name}>{cellValue(f, row)}</TableCell>
                        ),
                      )}
                      {cfg.userLinked && (
                        <TableCell className="text-muted-foreground">
                          {row.user && typeof row.user === "object"
                            ? String((row.user as Record<string, unknown>).email ?? "—")
                            : "—"}
                        </TableCell>
                      )}
                      <TableCell>
                        <div className="flex justify-end gap-1 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                          <Button
                            variant="ghost"
                            size="sm"
                            type="button"
                            className="size-8 p-0 text-muted-foreground"
                            aria-label="Изменить"
                            onClick={() => openEdit(row)}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            type="button"
                            className="size-8 p-0 text-muted-foreground hover:text-destructive"
                            aria-label="Удалить"
                            onClick={() => void remove(row)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
            )}
          </TableBody>
        </Table>
      </Card>

      <div className="flex items-center gap-3">
        <ButtonGroup>
          <Button
            variant="outline"
            size="sm"
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            <ChevronLeft data-icon="inline-start" />
            Назад
          </Button>
          <ButtonGroupText className="tabular-nums">
            {total === 0 ? "Нет записей" : `Показано ${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, total)} из ${total}`}
          </ButtonGroupText>
          <Button
            variant="outline"
            size="sm"
            type="button"
            disabled={page + 1 >= pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Вперёд
            <ChevronRight data-icon="inline-end" />
          </Button>
        </ButtonGroup>
      </div>

      {(creating || editing) && (
        <Card>
          <form
            className="grid gap-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <div className="flex items-center gap-3">
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${rowAccent(cfg.label)}`}
                aria-hidden
              >
                {creating ? <Plus className="size-4" /> : <Pencil className="size-4" />}
              </span>
              <div>
                <h2 className="text-base font-semibold">
                  {creating ? `Новый: ${cfg.title}` : `Изменить: ${cfg.title} #${editing!.id}`}
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Поля со звёздочкой обязательны
                </p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {creating && cfg.userLinked && (
                <>
                  <div className="grid gap-1.5 sm:col-span-2 lg:col-span-3">
                    <Label htmlFor="new-email">
                      Корпоративная почта<span className="text-destructive"> *</span>
                    </Label>
                    <div className="flex items-stretch overflow-hidden rounded-lg border border-input focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
                      <Input
                        id="new-email"
                        type="email"
                        spellCheck={false}
                        autoComplete="off"
                        placeholder="ivanov"
                        className="rounded-none border-0 focus-visible:ring-0 focus-visible:border-0"
                        value={form.email ?? ""}
                        onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                      />
                      <span className="flex select-none items-center border-l border-transparent px-2.5 text-sm text-muted-foreground">
                        {COMPANY_EMAIL_SUFFIX}
                      </span>
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Первый вход</Label>
                    <p className="rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                      Пароль не задаётся: после создания сервер выдаст одноразовый код из шести
                      цифр. Преподаватель входит по нему и тут же задаёт себе пароль.
                    </p>
                  </div>
                </>
              )}
              {cfg.fields.map((f) => (
                <div key={f.name} className={`grid gap-1.5${f.name === cfg.labelField || (entity === "discipline" && f.name === "teacher_id") ? " sm:col-span-2 lg:col-span-3" : ""}`}>
                  <Label>
                    {f.label}
                    {f.required && <span className="text-destructive"> *</span>}
                  </Label>
                  {entity === "discipline" && f.name === "teacher_id" ? (
                    <div className="grid gap-2">
                      {disciplineTeachers.map((assignment, index) => (
                        <div key={index} className="flex flex-wrap items-center gap-2">
                          <Select
                            value={assignment.teacher_id || undefined}
                            onValueChange={(v) => setDisciplineTeachers((prev) => prev.map((a, i) => i === index ? { ...a, teacher_id: v } : a))}
                          >
                            <SelectTrigger className="min-w-64 flex-1">
                              <SelectValue placeholder="— выберите преподавателя —" />
                            </SelectTrigger>
                            <SelectContent>
                              {optionsFor(f).map((o) => (
                                <SelectItem key={o.id} value={String(o.id)}>
                                  {o.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <label className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              className="size-4 accent-neutral-900"
                              checked={assignment.teaches_lab}
                              onChange={(e) => setDisciplineTeachers((prev) => prev.map((a, i) => i === index ? { ...a, teaches_lab: e.target.checked } : a))}
                            />
                            Ведёт лабораторные
                          </label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="size-8 p-0 text-muted-foreground hover:text-destructive"
                            aria-label="Убрать преподавателя"
                            disabled={disciplineTeachers.length === 1}
                            onClick={() => setDisciplineTeachers((prev) => prev.filter((_, i) => i !== index))}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-fit"
                        onClick={() => setDisciplineTeachers((prev) => [...prev, { teacher_id: "", teaches_lab: false }])}
                      >
                        <Plus data-icon="inline-start" /> Добавить преподавателя
                      </Button>
                    </div>
                  ) : f.type === "enum" ? (
                    <Select
                      value={form[f.name] || f.options?.[0]?.value || ""}
                      onValueChange={(v) => setForm((p) => ({ ...p, [f.name]: v }))}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(f.options ?? []).map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : f.type === "select" ? (
                    <Select
                      value={form[f.name] && form[f.name] !== NONE ? form[f.name] : NONE}
                      onValueChange={(v) => setForm((p) => ({ ...p, [f.name]: v }))}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="— выберите —" />
                      </SelectTrigger>
                      <SelectContent>
                        {!f.required && <SelectItem value={NONE}>— не указано —</SelectItem>}
                        {optionsFor(f).map((o) => (
                          <SelectItem key={o.id} value={String(o.id)}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      type={htmlInputType(f.type)}
                      value={form[f.name] ?? ""}
                      onChange={(e) => setForm((p) => ({ ...p, [f.name]: e.target.value }))}
                    />
                  )}
                </div>
              ))}
            </div>
            {formError && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">
                {formError}
              </div>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="submit" disabled={saving}>
                {saving && <Spinner data-icon="inline-start" />}
                {saving ? "Сохраняем…" : "Сохранить"}
              </Button>
              <Button variant="outline" type="button" onClick={closeForm}>
                Отмена
              </Button>
            </div>
          </form>
        </Card>
      )}
      {bulkCreating && entity === "student" && (
        <BulkStudentsDialog
          groups={options.group ?? []}
          defaultGroupId={filters.group_id}
          onClose={() => setBulkCreating(false)}
          onCreated={() => {
            void load();
            void loadStudentStats();
          }}
        />
      )}
      <Dialog open={issued !== null} onOpenChange={(open) => !open && setIssued(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Учётная запись создана</DialogTitle>
            <DialogDescription>
              Передайте преподавателю логин и временный пароль — они показываются один раз.
              После входа преподаватель сразу задаст свой пароль.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3">
              <div className="text-xs text-muted-foreground">логин (email)</div>
              <div className="text-sm font-medium">{issued?.email}</div>
              <div className="mt-2 text-xs text-muted-foreground">временный пароль</div>
              <div className="font-mono text-base tracking-wider break-all">{issued?.password}</div>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(
                    `Логин: ${String(issued?.email)}\nВременный пароль: ${String(issued?.password)}`,
                  );
                  toast({ message: "Логин и пароль скопированы", state: "success" });
                }}
              >
                <Copy className="size-4" />
                Скопировать
              </Button>
              <Button variant="outline" type="button" onClick={() => setIssued(null)}>
                Готово
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function htmlInputType(t: FieldConfig["type"]): string {
  switch (t) {
    case "number":
      return "number";
    case "date":
      return "date";
    case "time":
      return "time";
    default:
      return "text";
  }
}
