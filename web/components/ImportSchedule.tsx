"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileSpreadsheet, Loader2, Sparkles, TriangleAlert, Upload } from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClassesTable } from "@/components/import/ClassesTable";
import { GroupsCard, MissingTeachersCard, SkippedCard, SplitsCard } from "@/components/import/ImportCards";
import { ImportResult, ImportStats } from "@/components/import/ImportStats";
import type { ApplyResult, PreviewData } from "@/components/import/shared";
import type { Option } from "@/lib/entities";

/** Импорт расписания деканата: загрузка файла → предпросмотр → импорт. */
export function ImportSchedule() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [decisions, setDecisions] = useState<Record<string, { checked: boolean; email: string }>>({});
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  // ADR-001: создаваемые группы привязываются к деканату. ADMIN выбирает его
  // здесь; DEAN_ADMIN сервер игнорирует и берёт свой из сессии.
  const [deaneries, setDeaneries] = useState<Option[]>([]);
  const [deaneryId, setDeaneryId] = useState("");

  useEffect(() => {
    void fetch("/api/entities/deanery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "options", ref: "deanery" }),
    })
      .then((r) => r.json())
      .then((r: { data?: { items: Option[] } }) => {
        if (r.data) setDeaneries(r.data.items);
      });
  }, []);

  /** Строка идёт в импорт, если преподаватель найден или отмечен к добавлению. */
  const importableCount = useMemo(() => {
    if (!preview) return 0;
    return preview.classes.filter((c) => !c.skip_reason || decisions[c.teacher_name]?.checked).length;
  }, [preview, decisions]);

  const willCreate = useMemo(
    () => new Set(Object.entries(decisions).filter(([, v]) => v.checked).map(([name]) => name)),
    [decisions],
  );

  const upload = async (file: File) => {
    setBusy(true);
    setError("");
    setResult(null);
    setPreview(null);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/import/schedule", { method: "POST", body: form });
    const json = await res.json();
    setBusy(false);
    if (json.errors) {
      setError(json.errors.map((e: { message: string }) => e.message).join("; "));
      return;
    }
    setPreview(json.data as PreviewData);
    setDecisions(
      Object.fromEntries(
        (json.data.missing_teachers as PreviewData["missing_teachers"]).map((m) => [
          m.name,
          { checked: true, email: m.suggested_email },
        ]),
      ),
    );
    toast({ message: `Разобрано записей: ${json.data.total}`, state: "success" });
  };

  const apply = async () => {
    if (!preview) return;
    const noEmail = Object.entries(decisions).find(([, v]) => v.checked && !v.email.trim());
    if (noEmail) {
      setError(`Укажите почту для преподавателя «${noEmail[0]}» — учётная запись без почты не создаётся`);
      return;
    }
    setBusy(true);
    setError("");
    const res = await fetch("/api/import/schedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "apply",
        deaneryId: Number(deaneryId),
        classes: preview.classes,
        create_teachers: Object.entries(decisions)
          .filter(([, v]) => v.checked)
          .map(([name, v]) => ({ name, email: v.email })),
      }),
    });
    const json = await res.json();
    setBusy(false);
    if (json.errors) {
      setError(json.errors.map((e: { message: string }) => e.message).join("; "));
      return;
    }
    setResult(json.data as ApplyResult);
    toast({
      message: `Импортировано занятий: ${json.data.created_classes} (дубликатов пропущено: ${json.data.duplicates})`,
      state: "success",
    });
    setPreview(null);
    setDecisions({});
    if (fileRef.current) fileRef.current.value = "";
    router.refresh();
  };

  const pickFile = (file: File | undefined) => {
    if (file) void upload(file);
  };

  return (
    <section className="grid gap-5">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">Импорт расписания</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Файл деканата: группы, их подгруппы, предметы, преподаватели и аудитории. Сначала
          предпросмотр, потом импорт — повторный импорт того же файла не создаёт дубликатов.
        </p>
      </header>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pickFile(e.dataTransfer.files?.[0]);
        }}
        className={`group relative overflow-hidden rounded-2xl border border-dashed bg-card p-6 transition-colors ${
          dragging ? "border-primary bg-accent/40" : "border-border hover:border-foreground/20"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-muted">
              {busy ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <FileSpreadsheet className="size-5 text-muted-foreground" />
              )}
            </span>
            <div>
              <div className="font-medium">Перетащите файл .xlsx или выберите его</div>
              <div className="text-sm text-muted-foreground">
                Один лист, шапка с кодами групп и подгрупп в строках вида «26ИСиТ1д_1»
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                pickFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <Button type="button" variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>
              <Upload /> Выбрать файл
            </Button>
            <Select value={deaneryId} onValueChange={setDeaneryId}>
              <SelectTrigger className="w-56" aria-label="Деканат новых групп">
                <SelectValue placeholder="Деканат новых групп" />
              </SelectTrigger>
              <SelectContent>
                {deaneries.map((d) => (
                  <SelectItem key={d.id} value={String(d.id)}>
                    {d.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {preview && (
              <Button type="button" disabled={busy || importableCount === 0} onClick={() => void apply()}>
                {busy ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Импортировать{" "}
                {importableCount}
              </Button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          {error}
        </div>
      )}

      {result && (
        <Card className="rounded-2xl border-border/70">
          <CardHeader className="pb-3">
            <CardTitle className="text-base tracking-tight">Результат импорта</CardTitle>
            <CardDescription>
              Расписание появилось в кабинетах преподавателей и в календаре
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ImportResult result={result} />
          </CardContent>
        </Card>
      )}

      {preview && (
        <>
          <ImportStats preview={preview} importable={importableCount} />

          {preview.duplicates > 0 && (
            <div className="rounded-2xl border border-warning/30 bg-warning/5 p-4 text-sm">
              <div className="font-medium">
                {importableCount === 0
                  ? "Это расписание уже загружено"
                  : `В файле уже загружены пары: ${preview.duplicates}`}
              </div>
              <p className="mt-1 text-muted-foreground">
                {importableCount === 0
                  ? "Все занятия из файла есть в системе. Повторный импорт недоступен."
                  : "Совпавшие занятия будут пропущены, новые можно импортировать."}
              </p>
            </div>
          )}

          <GroupsCard
            title={preview.title}
            faculty={preview.faculty}
            form={preview.education_form}
            years={preview.years}
            groups={preview.groups}
          />

          <SplitsCard splits={preview.splits} />

          <MissingTeachersCard
            missing={preview.missing_teachers}
            decisions={decisions}
            onToggle={(name, checked) =>
              setDecisions((prev) => ({ ...prev, [name]: { ...prev[name], checked } }))
            }
            onEmail={(name, email) =>
              setDecisions((prev) => ({ ...prev, [name]: { ...prev[name], email } }))
            }
          />

          <SkippedCard skipped={preview.skipped_cells} />

          <ClassesTable classes={preview.classes} willCreate={willCreate} />

          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Sparkles className="size-3.5" />
            Подгруппы одной группы без расхождений импортируются одной общей парой — так в календаре
            не появляется лишних событий.
          </p>
        </>
      )}
    </section>
  );
}