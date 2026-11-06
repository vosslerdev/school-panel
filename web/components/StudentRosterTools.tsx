"use client";

import { GraduationCap, ListPlus, MoreHorizontal, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";

import { Menu } from "@/components/panelui/menu";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import type { Option } from "@/lib/entities";

export interface StudentGroupStat {
  id: number;
  name: string;
  status: "active" | "graduated";
  count: number;
}

export interface StudentStats {
  total: number;
  active: number;
  archived: number;
  groups: StudentGroupStat[];
}

interface StudentOverviewProps {
  stats: StudentStats | null;
  loading: boolean;
  error: string;
  selectedGroupId: string;
  onSelectGroup: (groupId: string) => void;
  onRetry: () => void;
  /** Перечитать сводку и список после выпуска/возврата группы. */
  onRefresh: () => void;
}

export function StudentOverview({
  stats,
  loading,
  error,
  selectedGroupId,
  onSelectGroup,
  onRetry,
  onRefresh,
}: StudentOverviewProps) {
  // Выпуск требует подтверждения: уводит из рабочих списков всю группу.
  const [pending, setPending] = useState<StudentGroupStat | null>(null);
  const [busy, setBusy] = useState(false);

  const runGroupStatus = async (group: StudentGroupStat, status: "graduated" | "active") => {
    setBusy(true);
    const res = await fetch("/api/entities/student", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "graduate_group", group_id: group.id, status }),
    });
    const result = (await res.json()) as {
      ok?: boolean;
      errors?: { message: string }[];
      data?: { archived?: number };
    };
    setBusy(false);
    if (!res.ok || result.errors || !result.ok) {
      toast({
        message: result.errors?.map((e) => e.message).join("; ") || "Не удалось изменить статус группы",
        state: "error",
      });
      return;
    }
    toast({
      message:
        status === "graduated"
          ? `Группа «${group.name}» выпущена${result.data?.archived ? ` · в архив: ${result.data.archived}` : ""}`
          : `Группа «${group.name}» снова в работе`,
      state: "success",
    });
    setPending(null);
    onRefresh();
  };

  if (loading && !stats) {
    return (
      <div className="grid gap-3 rounded-xl border bg-card p-4" aria-label="Загрузка сводки по студентам">
        <div className="grid grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
        <span className="flex-1 text-destructive">Не удалось загрузить сводку: {error}</span>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Повторить
        </Button>
      </div>
    );
  }

  if (!stats) return null;

  return (
    <section className="overflow-hidden rounded-xl border bg-card" aria-label="Сводка по студентам">
      <div className="grid grid-cols-3 divide-x divide-border">
        <SummaryValue label="Всего студентов" value={stats.total} emphasis />
        <SummaryValue label="Учатся" value={stats.active} />
        <SummaryValue label="В архиве" value={stats.archived} />
      </div>
      <div className="border-t px-3 py-3 sm:px-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="text-sm font-semibold">По группам</h2>
          <p className="text-xs text-muted-foreground">Выберите группу, чтобы открыть её состав</p>
        </div>
        {stats.groups.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Сначала создайте академическую группу.</p>
        ) : (
          <div className="mt-3 grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
            {stats.groups.map((group) => {
              const selected = selectedGroupId === String(group.id);
              return (
                <div
                  key={group.id}
                  className={`flex min-w-0 items-stretch gap-0.5 rounded-lg border transition-colors ${
                    selected
                      ? "border-foreground bg-foreground text-background"
                      : "bg-background hover:border-foreground/30"
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={selected}
                    title={`Показать студентов группы ${group.name}`}
                    onClick={() => onSelectGroup(selected ? "" : String(group.id))}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg py-2 pl-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium">{group.name}</span>
                      {group.status === "graduated" && (
                        <span className={`mt-0.5 block text-[11px] ${selected ? "text-background/70" : "text-muted-foreground"}`}>
                          выпущена
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 pr-1 text-xl font-semibold tabular-nums tracking-tight">{group.count}</span>
                  </button>
                  <Menu>
                    <Menu.Trigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Действия с группой ${group.name}`}
                          className={`my-0.5 ${selected ? "text-background/70 hover:bg-background/10 hover:text-background" : "text-muted-foreground"}`}
                        />
                      }
                    >
                      <MoreHorizontal />
                    </Menu.Trigger>
                    <Menu.Content align="end">
                      {group.status === "graduated" ? (
                        <Menu.Item onClick={() => void runGroupStatus(group, "active")}>
                          <Undo2 />
                          Вернуть в работу
                          <Menu.Description>студенты останутся в архиве</Menu.Description>
                        </Menu.Item>
                      ) : (
                        <Menu.Item onClick={() => setPending(group)}>
                          <GraduationCap />
                          Выпустить группу
                          <Menu.Description>студенты уйдут в архив</Menu.Description>
                        </Menu.Item>
                      )}
                    </Menu.Content>
                  </Menu>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={pending !== null} onOpenChange={(open) => !open && !busy && setPending(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Выпустить группу «{pending?.name}»?</DialogTitle>
            <DialogDescription>
              Группа «{pending?.name}» ({pending?.count} чел.) станет «выпущенной» и уйдёт из
              рабочих списков, её действующие студенты — в архив. Отметки посещаемости и история
              сохранятся полностью: группа и студенты останутся в отчётах и во вкладке «Архив».
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setPending(null)}>
              Отмена
            </Button>
            <Button type="button" disabled={busy} onClick={() => pending && void runGroupStatus(pending, "graduated")}>
              {busy ? <Spinner data-icon="inline-start" /> : <GraduationCap data-icon="inline-start" />}
              {busy ? "Выпускаем…" : "Выпустить"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function SummaryValue({ label, value, emphasis = false }: { label: string; value: number; emphasis?: boolean }) {
  return (
    <div className="px-3 py-3 sm:px-4">
      <p className="truncate text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 font-semibold tabular-nums tracking-tight ${emphasis ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl"}`}>
        {value}
      </p>
    </div>
  );
}

interface BulkStudentLine {
  name: string;
  phone: string;
}

function parseStudentList(value: string): BulkStudentLine[] {
  return value
    .split(/\r?\n/)
    .map((line) => {
      const parts = line.includes("\t") ? line.split("\t") : line.split(";");
      return {
        name: (parts.shift() ?? "").trim().replace(/\s+/g, " "),
        phone: parts.join(" ").trim(),
      };
    })
    .filter((row) => row.name || row.phone);
}

interface BulkStudentsDialogProps {
  groups: Option[];
  defaultGroupId?: string;
  onClose: () => void;
  onCreated: () => void;
}

export function BulkStudentsDialog({ groups, defaultGroupId, onClose, onCreated }: BulkStudentsDialogProps) {
  const [groupId, setGroupId] = useState(defaultGroupId ?? "");
  const [list, setList] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const students = useMemo(() => parseStudentList(list), [list]);

  const save = async () => {
    if (!groupId) {
      setError("Выберите группу");
      return;
    }
    if (students.length === 0) {
      setError("Вставьте хотя бы одно ФИО");
      return;
    }
    const emptyNameIndex = students.findIndex((student) => !student.name);
    if (emptyNameIndex >= 0) {
      setError(`В строке ${emptyNameIndex + 1} не указано ФИО`);
      return;
    }

    setSaving(true);
    setError("");
    const response = await fetch("/api/entities/student", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "bulk_create",
        group_id: Number(groupId),
        students,
      }),
    });
    const result = await response.json() as { errors?: { message: string }[] };
    setSaving(false);
    if (!response.ok || result.errors) {
      setError(result.errors?.map((item) => item.message).join("; ") || "Не удалось добавить студентов");
      return;
    }

    toast({ message: `Добавлено студентов: ${students.length}`, state: "success" });
    onCreated();
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Добавить студентов списком</DialogTitle>
          <DialogDescription>
            Вставьте по одному студенту в строку. Телефон необязателен: отделите его от ФИО табуляцией или точкой с запятой.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2">
          <Label htmlFor="bulk-student-group">Группа</Label>
          <Select value={groupId || undefined} onValueChange={setGroupId} disabled={saving}>
            <SelectTrigger id="bulk-student-group" className="w-full">
              <SelectValue placeholder="Выберите группу" />
            </SelectTrigger>
            <SelectContent>
              {groups.map((group) => (
                <SelectItem key={group.id} value={String(group.id)}>
                  {group.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="bulk-student-list">Список студентов</Label>
          <Textarea
            id="bulk-student-list"
            value={list}
            onChange={(event) => {
              setList(event.target.value);
              setError("");
            }}
            disabled={saving}
            placeholder={"Иванова Анна Сергеевна\nПетров Алексей; +375 29 123-45-67\nСидорова Мария"}
            className="min-h-44 resize-y"
          />
          <p className="text-xs text-muted-foreground">Пустые строки будут пропущены. Можно вставить два столбца из Excel.</p>
        </div>

        {students.length > 0 && (
          <div className="rounded-lg border">
            <div className="flex items-center justify-between border-b px-3 py-2 text-xs">
              <span className="font-medium">Проверьте список</span>
              <span className="text-muted-foreground">Строк: {students.length}</span>
            </div>
            <ol className="max-h-48 divide-y overflow-y-auto">
              {students.map((student, index) => (
                <li key={`${index}-${student.name}`} className="flex items-baseline gap-3 px-3 py-2">
                  <span className="w-5 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{index + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{student.name || "ФИО не указано"}</span>
                  {student.phone && <span className="hidden truncate text-xs text-muted-foreground sm:block">{student.phone}</span>}
                </li>
              ))}
            </ol>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Отмена
          </Button>
          <Button type="button" disabled={saving || !groupId || students.length === 0} onClick={() => void save()}>
            {saving ? <Spinner data-icon="inline-start" /> : <ListPlus data-icon="inline-start" />}
            {saving ? "Добавляем…" : `Добавить${students.length ? ` (${students.length})` : ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
