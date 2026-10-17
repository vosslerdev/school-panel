"use client";

import { useCallback, useEffect, useState } from "react";
import { Ban, Smartphone, Ticket } from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Option } from "@/lib/entities";

interface ApiResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

async function api<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch("/api/devices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

interface DeviceRow {
  id: number;
  device_uid: string;
  teacher: { name: string };
}

interface InvitationRow {
  id: number;
  teacher_id: number;
  expires_at: string;
  teacher: { name: string };
}

export function DevicesManager() {
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [teachers, setTeachers] = useState<Option[]>([]);
  const [teacherId, setTeacherId] = useState("");
  const [loading, setLoading] = useState(true);
  const [codeShown, setCodeShown] = useState<{ code: string; teacher: string; expires: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await api<{ devices: DeviceRow[]; invitations: InvitationRow[] }>({ action: "list" });
    if (res.errors) toast({ message: res.errors[0].message, state: "error" });
    else if (res.data) {
      setDevices(res.data.devices);
      setInvitations(res.data.invitations);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    void fetch("/api/entities/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "options", ref: "teacher" }),
    })
      .then((r) => r.json())
      .then((r) => {
        if (r.data) setTeachers(r.data.items);
      });
  }, [load]);

  const invite = async () => {
    if (!teacherId) {
      toast({ message: "Выберите преподавателя", state: "error" });
      return;
    }
    const res = await api<{ code: string; expires_at: string }>({
      action: "invite",
      teacher_id: Number(teacherId),
    });
    if (res.errors || !res.data) {
      toast({ message: res.errors?.[0].message ?? "Ошибка", state: "error" });
      return;
    }
    const name = teachers.find((t) => String(t.id) === teacherId)?.label ?? "";
    setCodeShown({ code: res.data.code, teacher: name, expires: res.data.expires_at });
    setTeacherId("");
    void load();
  };

  const revoke = async (d: DeviceRow) => {
    if (!window.confirm(`Отозвать устройство преподавателя «${d.teacher.name}»?`)) return;
    const res = await api({ action: "revoke", id: d.id });
    if (res.errors) toast({ message: res.errors[0].message, state: "error" });
    else {
      toast({ message: "Устройство отозвано", state: "success" });
      void load();
    }
  };

  return (
    <section className="grid gap-5">
      <div>
        <h1 className="text-xl font-semibold">Устройства преподавателей</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Привязка мобильного клиента: преподаватель вводит одноразовый код, приложение
          генерирует пару ключей и регистрирует устройство.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Новое приглашение</CardTitle>
          <CardDescription>Шестизначный код действует 15 минут и одноразовый</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="grid min-w-72 gap-1.5">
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
          <Button type="button" onClick={() => void invite()}>
            <Ticket data-icon="inline-start" />
            Сгенерировать код
          </Button>
        </CardContent>
      </Card>

      {invitations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ожидают привязки</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            {invitations.map((i) => (
              <div key={i.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                <span className="font-medium">{i.teacher.name}</span>
                <span className="text-muted-foreground">
                  истекает {new Date(i.expires_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="py-0">
        {loading ? (
          <div className="grid gap-3 p-6">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-2/3" />
          </div>
        ) : devices.length === 0 ? (
          <Empty className="border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Smartphone />
              </EmptyMedia>
              <EmptyTitle>Ни одно устройство не привязано</EmptyTitle>
              <EmptyDescription>
                Выпустите код выше — преподаватель введёт его в мобильном клиенте
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">ID</TableHead>
                <TableHead>Преподаватель</TableHead>
                <TableHead>Device UID</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {devices.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <Badge variant="secondary">{d.id}</Badge>
                  </TableCell>
                  <TableCell className="font-medium">{d.teacher.name}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{d.device_uid.slice(0, 24)}…</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="destructive"
                      size="sm"
                      type="button"
                      onClick={() => void revoke(d)}
                    >
                      <Ban data-icon="inline-start" />
                      Отозвать
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog open={codeShown !== null} onOpenChange={(o) => !o && setCodeShown(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Код привязки</DialogTitle>
            <DialogDescription>
              Передайте код преподавателю {codeShown?.teacher}. Код показывается один раз.
            </DialogDescription>
          </DialogHeader>
          <div className="grid place-items-center gap-2 py-2">
            <span className="rounded-xl bg-primary px-6 py-4 font-mono text-4xl font-bold tracking-[0.3em] text-primary-foreground">
              {codeShown?.code}
            </span>
            <span className="text-xs text-muted-foreground">
              действует 15 минут · истекает{" "}
              {codeShown && new Date(codeShown.expires).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
