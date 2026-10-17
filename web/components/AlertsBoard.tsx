"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, Loader2, RefreshCw } from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TICKET_STATUS_LABEL, type Ticket, type TicketStatus } from "@/lib/tickets-shared";

const STATUS_VARIANT: Record<TicketStatus, "default" | "secondary" | "outline"> = {
  new: "default",
  in_progress: "secondary",
  resolved: "outline",
};

function fmt(value: string): string {
  return new Date(value).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function adminApi<T>(payload: Record<string, unknown>): Promise<{ data?: T; errors?: { message: string }[] }> {
  const res = await fetch("/api/tickets/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

/** «Алерты»: обращения преподавателей — ответить, взять в работу, закрыть. */
export function AlertsBoard() {
  const [items, setItems] = useState<Ticket[]>([]);
  const [status, setStatus] = useState<TicketStatus | "ALL">("ALL");
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    const res = await adminApi<{ items: Ticket[] }>({ action: "list", status });
    if (res.errors) {
      toast({ message: res.errors.map((e) => e.message).join("; "), state: "error" });
      return;
    }
    setItems(res.data?.items ?? []);
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (id: number, action: { reply?: string; status?: TicketStatus }) => {
    setBusy(id);
    const res = await adminApi({ action: "answer", id, ...action });
    setBusy(null);
    if (res.errors) {
      toast({ message: "Не удалось сохранить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    toast({ message: "Сохранено", state: "success" });
    void load();
  };

  const open = items.filter((t) => t.status !== "resolved").length;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <BellRing className="size-4" /> Алерты
            {open > 0 && <Badge variant="destructive">{open}</Badge>}
          </h2>
          <p className="text-sm text-muted-foreground">
            Обращения преподавателей из раздела «Помощь → Создать тикет». Ответ виден автору в его
            профиле помощи.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid min-w-44 gap-1.5">
            <Label>Статус</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as TicketStatus | "ALL")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Все</SelectItem>
                <SelectItem value="new">Новые</SelectItem>
                <SelectItem value="in_progress">В работе</SelectItem>
                <SelectItem value="resolved">Решённые</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw /> Обновить
          </Button>
        </div>
      </div>

      {items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia>
              <BellRing className="size-8" />
            </EmptyMedia>
            <EmptyTitle>Обращений нет</EmptyTitle>
            <EmptyDescription>Преподаватели пока не отправляли тикетов</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-3">
          {items.map((t) => (
            <Card key={t.id} className="shadow-xs">
              <CardContent className="grid gap-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-medium">{t.subject}</div>
                    <div className="text-xs text-muted-foreground">
                      {t.authorName}
                      {t.authorEmail ? ` · ${t.authorEmail}` : ""} · {fmt(t.createdAt)}
                    </div>
                  </div>
                  <Badge variant={STATUS_VARIANT[t.status]}>
                    {TICKET_STATUS_LABEL[t.status]}
                  </Badge>
                </div>

                <p className="text-sm whitespace-pre-wrap">{t.body}</p>

                {t.adminReply && (
                  <div className="rounded-md bg-muted/60 p-2.5 text-sm">
                    <div className="mb-1 text-xs font-medium text-muted-foreground">
                      Ваш ответ · {fmt(t.updatedAt)}
                    </div>
                    <p className="whitespace-pre-wrap">{t.adminReply}</p>
                  </div>
                )}

                <Textarea
                  rows={3}
                  value={replies[t.id] ?? ""}
                  placeholder="Ответ преподавателю…"
                  onChange={(e) => setReplies((p) => ({ ...p, [t.id]: e.target.value }))}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy === t.id || !(replies[t.id] ?? "").trim()}
                    onClick={() => void act(t.id, { reply: replies[t.id] })}
                  >
                    {busy === t.id && <Loader2 className="animate-spin" />} Ответить
                  </Button>
                  {t.status !== "in_progress" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy === t.id}
                      onClick={() => void act(t.id, { status: "in_progress" })}
                    >
                      В работу
                    </Button>
                  )}
                  {t.status !== "resolved" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy === t.id}
                      onClick={() =>
                        void act(t.id, {
                          status: "resolved",
                          ...((replies[t.id] ?? "").trim() ? { reply: replies[t.id] } : {}),
                        })
                      }
                    >
                      Закрыть
                    </Button>
                  )}
                  {t.status === "resolved" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busy === t.id}
                      onClick={() => void act(t.id, { status: "in_progress" })}
                    >
                      Открыть снова
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}