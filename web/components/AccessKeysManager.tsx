"use client";

import { Copy, KeyRound, Ban } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "@/components/ui/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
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
import { ACCESS_KEY_TTL_DAYS } from "@/lib/access-key-format";
import { Option } from "@/lib/entities";

interface GqlError {
  message: string;
}

interface ApiResponse<T> {
  data?: T;
  errors?: GqlError[];
}

interface KeyRow {
  id: number;
  teacher_id: number;
  key_prefix: string;
  issued_at: string;
  expires_at: string;
  revoked_at: string | null;
  last_used_at: string | null;
  teacher: { name: string };
}

async function api<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch("/api/access-keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function statusOf(key: KeyRow): { label: string; variant: "default" | "secondary" | "outline" } {
  if (key.revoked_at) return { label: "Отозван", variant: "outline" };
  if (new Date(key.expires_at).getTime() <= Date.now()) return { label: "Истёк", variant: "outline" };
  return { label: "Активен", variant: "default" };
}

export function AccessKeysManager() {
  const [keys, setKeys] = useState<KeyRow[] | null>(null);
  const [teachers, setTeachers] = useState<Option[]>([]);
  const [teacherId, setTeacherId] = useState("");
  const [issued, setIssued] = useState<{ key: string; teacher: string; expires: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await api<{ keys: KeyRow[] }>({ action: "list" });
    if (res.errors) {
      toast({ message: res.errors.map((e) => e.message).join("; "), state: "error" });
      setKeys([]);
      return;
    }
    setKeys(res.data?.keys ?? []);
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
    const res = await api<{ issued: { key: string; expires_at: string } }>({
      action: "issue",
      teacher_id: Number(teacherId),
    });
    setBusy(false);
    if (res.errors) {
      toast({ message: res.errors.map((e) => e.message).join("; "), state: "error" });
      return;
    }
    const teacher = teachers.find((t) => String(t.id) === teacherId);
    setIssued({
      key: res.data!.issued.key,
      teacher: teacher?.label ?? `Преподаватель #${teacherId}`,
      expires: res.data!.issued.expires_at,
    });
    void load();
  };

  const revoke = async (key: KeyRow) => {
    if (!window.confirm(`Отозвать ключ ${key.teacher.name}? Преподаватель потеряет доступ до перевыпуска.`)) {
      return;
    }
    const res = await api({ action: "revoke", id: key.id });
    if (res.errors) {
      toast({ message: res.errors.map((e) => e.message).join("; "), state: "error" });
      return;
    }
    toast({ message: "Ключ отозван", state: "success" });
    void load();
  };

  const copyKey = async () => {
    if (!issued) return;
    await navigator.clipboard.writeText(issued.key);
    toast({ message: "Ключ скопирован", state: "success" });
  };

  return (
    <section className="grid gap-5">
      <div>
        <h2 className="text-base font-semibold">Ключи входа</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Преподаватель входит по ключу вместо пароля. Ключ показывается один раз, действует{" "}
          {ACCESS_KEY_TTL_DAYS} дней, при перевыпуске прежний ключ перестаёт работать.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Выдать ключ</CardTitle>
          <CardDescription>Ключ заменяет пароль преподавателя, пока действует</CardDescription>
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
            {busy ? <Spinner data-icon="inline-start" /> : <KeyRound data-icon="inline-start" />}
            {busy ? "Выпускаем…" : "Выдать ключ"}
          </Button>
        </CardContent>
      </Card>

      {!keys && (
        <Card>
          <CardContent className="grid gap-3 py-6">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-9 w-full" />
          </CardContent>
        </Card>
      )}

      {keys && keys.length === 0 && (
        <Card>
          <Empty className="border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <KeyRound />
              </EmptyMedia>
              <EmptyTitle>Ключи ещё не выдавались</EmptyTitle>
              <EmptyDescription>
                Выберите преподавателя выше и выпустите ключ — он заменит пароль на 30 дней
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      )}

      {keys && keys.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Выданные ключи</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Преподаватель</TableHead>
                  <TableHead>Ключ</TableHead>
                  <TableHead>Выдан</TableHead>
                  <TableHead>Истекает</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {keys.map((k) => {
                  const status = statusOf(k);
                  return (
                    <TableRow key={k.id}>
                      <TableCell className="font-medium">{k.teacher.name}</TableCell>
                      <TableCell className="font-mono text-xs">NM-{k.key_prefix}…</TableCell>
                      <TableCell>{formatDate(k.issued_at)}</TableCell>
                      <TableCell>{formatDate(k.expires_at)}</TableCell>
                      <TableCell>
                        <Badge variant={status.variant}>{status.label}</Badge>
                        {k.last_used_at && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            вход {formatDate(k.last_used_at)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {!k.revoked_at && (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => void revoke(k)}
                          >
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
            <DialogTitle>Ключ выдан</DialogTitle>
            <DialogDescription>
              Передайте ключ преподавателю. Он показывается один раз и действует до{" "}
              {issued ? formatDate(issued.expires) : ""}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="rounded-lg border bg-muted/50 px-4 py-3">
              <div className="font-mono text-lg tracking-wider break-all">{issued?.key}</div>
              <div className="mt-1 text-xs text-muted-foreground">{issued?.teacher}</div>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => void copyKey()}>
                <Copy data-icon="inline-start" />
                Скопировать
              </Button>
              <Button variant="outline" onClick={() => setIssued(null)}>
                Готово
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}