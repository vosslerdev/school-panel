"use client";

import { Ban, Copy, Hash } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "@/components/ui/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Option } from "@/lib/entities";
import { LOGIN_CODE_LENGTH, LOGIN_CODE_TTL_HOURS } from "@/lib/login-code-format";

interface CodeRow {
  id: number;
  teacher_id: number;
  code_tail: string;
  created_at: string;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
  teacher: { name: string } | null;
}

interface GqlError {
  message: string;
}

async function api<T>(payload: Record<string, unknown>): Promise<{ data?: T; errors?: GqlError[] }> {
  const res = await fetch("/api/login-codes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusOf(code: CodeRow): { label: string; variant: "default" | "secondary" | "outline" } {
  if (code.revoked_at) return { label: "Отозван", variant: "outline" };
  if (code.used_at) return { label: "Использован", variant: "secondary" };
  if (new Date(code.expires_at).getTime() <= Date.now()) return { label: "Истёк", variant: "outline" };
  return { label: "Действует", variant: "default" };
}

export function LoginCodesManager() {
  const [codes, setCodes] = useState<CodeRow[] | null>(null);
  const [teachers, setTeachers] = useState<Option[]>([]);
  const [teacherId, setTeacherId] = useState("");
  const [issued, setIssued] = useState<{ code: string; teacher: string; expires: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await api<{ codes: CodeRow[] }>({ action: "list" });
    if (res.errors) {
      toast({ message: res.errors.map((e) => e.message).join("; "), state: "error" });
      setCodes([]);
      return;
    }
    setCodes(res.data?.codes ?? []);
  }, []);

  useEffect(() => {
    void load();
    void fetch("/api/entities/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "options", ref: "teacher" }),
    })
      .then((r) => r.json())
      .then((json: { data?: { items: Option[] } }) => setTeachers(json.data?.items ?? []))
      .catch(() => setTeachers([]));
  }, [load]);

  const issue = async () => {
    if (!teacherId) return;
    setBusy(true);
    const res = await api<{ issued: { code: string; expires_at: string } }>({
      action: "issue",
      teacher_id: Number(teacherId),
    });
    setBusy(false);
    if (res.errors || !res.data) {
      toast({ message: res.errors?.map((e) => e.message).join("; ") ?? "Не удалось выдать код", state: "error" });
      return;
    }
    const teacher = teachers.find((t) => String(t.id) === teacherId);
    setIssued({
      code: res.data.issued.code,
      teacher: teacher?.label ?? `Преподаватель #${teacherId}`,
      expires: res.data.issued.expires_at,
    });
    void load();
  };

  const revoke = async (code: CodeRow) => {
    const name = code.teacher?.name ?? `преподавателя #${code.teacher_id}`;
    if (!window.confirm(`Отозвать код для «${name}»? Преподаватель не сможет войти по нему.`)) return;
    const res = await api({ action: "revoke", id: code.id });
    if (res.errors) {
      toast({ message: res.errors.map((e) => e.message).join("; "), state: "error" });
      return;
    }
    toast({ message: "Код отозван", state: "success" });
    void load();
  };

  return (
    <section className="grid gap-5">
      <div>
        <h2 className="text-base font-semibold">Коды первого входа</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Преподавателю, у которого ещё нет пароля, выдаётся одноразовый код из шести цифр. Он
          действует {LOGIN_CODE_TTL_HOURS} часа, сгорает после первого входа, а преподаватель сразу
          задаёт себе пароль. Код нового преподавателя выдаётся автоматически при создании.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Выдать код</CardTitle>
          <CardDescription>Прежний неиспользованный код этого преподавателя перестаёт работать</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="grid min-w-64 flex-1 gap-1.5">
            <Label>Преподаватель</Label>
            <Select value={teacherId || undefined} onValueChange={setTeacherId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={teachers.length ? "— выберите —" : "нет преподавателей"} />
              </SelectTrigger>
              <SelectContent>
                {teachers.map((t) => (
                  <SelectItem key={t.id} value={String(t.id)}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => void issue()} disabled={!teacherId || busy}>
            {busy ? <Spinner data-icon="inline-start" /> : <Hash data-icon="inline-start" />}
            {busy ? "Выпускаем…" : "Выдать код"}
          </Button>
        </CardContent>
      </Card>

      {!codes && (
        <Card>
          <CardContent className="grid gap-3 py-6">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-9 w-full" />
          </CardContent>
        </Card>
      )}

      {codes && codes.length === 0 && (
        <Card>
          <Empty className="border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Hash />
              </EmptyMedia>
              <EmptyTitle>Коды ещё не выдавались</EmptyTitle>
              <EmptyDescription>
                Новому преподавателю код выдаётся сам при создании учётной записи
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      )}

      {codes && codes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Выданные коды</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Преподаватель</TableHead>
                  <TableHead>Код</TableHead>
                  <TableHead>Создан</TableHead>
                  <TableHead>Истекает</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {codes.map((c) => {
                  const status = statusOf(c);
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.teacher?.name ?? `#${c.teacher_id}`}</TableCell>
                      <TableCell className="font-mono text-xs">••{c.code_tail}</TableCell>
                      <TableCell>{formatDate(c.created_at)}</TableCell>
                      <TableCell>{formatDateTime(c.expires_at)}</TableCell>
                      <TableCell>
                        <Badge variant={status.variant}>{status.label}</Badge>
                        {c.used_at && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            вход {formatDateTime(c.used_at)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {!c.revoked_at && !c.used_at && (
                          <Button size="sm" variant="destructive" onClick={() => void revoke(c)}>
                            <Ban data-icon="inline-start" />
                            Отозвать
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={issued !== null} onOpenChange={(open) => !open && setIssued(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Код выдан</DialogTitle>
            <DialogDescription>
              Передайте код преподавателю — он показывается один раз и действует до{" "}
              {issued ? formatDateTime(issued.expires) : ""}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid justify-items-center gap-2 rounded-lg border bg-muted/40 px-4 py-4">
              <InputOTP
                maxLength={LOGIN_CODE_LENGTH}
                value={issued?.code ?? ""}
                readOnly
                containerClassName="gap-2"
                className="pointer-events-none"
              >
                <InputOTPGroup>
                  {Array.from({ length: LOGIN_CODE_LENGTH }, (_, i) => (
                    <InputOTPSlot key={i} index={i} className="size-10 text-lg" />
                  ))}
                </InputOTPGroup>
              </InputOTP>
              <div className="text-xs text-muted-foreground">{issued?.teacher}</div>
            </div>
            <p className="text-xs text-muted-foreground">
              Преподаватель входит по коду на странице «Войти по коду», после чего сразу задаёт себе
              пароль. Код повторно не работает.
            </p>
            <DialogFooter>
              <Button
                onClick={() => {
                  if (!issued) return;
                  void navigator.clipboard.writeText(issued.code);
                  toast({ message: "Код скопирован", state: "success" });
                }}
              >
                <Copy data-icon="inline-start" />
                Скопировать код
              </Button>
              <Button variant="outline" onClick={() => setIssued(null)}>
                Готово
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
