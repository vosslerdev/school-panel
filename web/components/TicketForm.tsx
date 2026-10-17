"use client";

import { useState } from "react";
import { LifeBuoy, Loader2, MessageSquarePlus, Send } from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Ticket } from "@/lib/tickets-shared";

const STATUS_LABEL: Record<Ticket["status"], string> = {
  new: "новый",
  in_progress: "в работе",
  resolved: "решён",
};

const STATUS_VARIANT: Record<Ticket["status"], "default" | "secondary" | "outline"> = {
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

async function ticketsApi<T>(payload: Record<string, unknown>): Promise<{ data?: T; errors?: { message: string }[] }> {
  const res = await fetch("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

/** «Помощь → Создать тикет»: преподаватель пишет обращение и видит ответы. */
export function TicketForm() {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<Ticket[] | null>(null);

  const submit = async () => {
    setSaving(true);
    const res = await ticketsApi<{ ticket: Ticket }>({ action: "create", subject, body });
    setSaving(false);
    if (res.errors) {
      toast({ message: "Не удалось отправить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    setSubject("");
    setBody("");
    toast({ message: "Тикет отправлен администратору", state: "success" });
    void load();
  };

  const load = async () => {
    const res = await ticketsApi<{ items: Ticket[] }>({ action: "list" });
    if (res.errors) {
      toast({ message: res.errors.map((e) => e.message).join("; "), state: "error" });
      return;
    }
    setItems(res.data?.items ?? []);
  };

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="text-base">Создать тикет</CardTitle>
            <CardDescription>
              Опишите проблему — обращение попадёт администратору в раздел «Алерты», ответ увидите здесь.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="tk-subject">
              <MessageSquarePlus className="size-3.5" /> Тема
            </Label>
            <Input
              id="tk-subject"
              value={subject}
              maxLength={200}
              placeholder="Например: не открывается календарь"
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tk-body">Что случилось</Label>
            <Textarea
              id="tk-body"
              rows={5}
              value={body}
              maxLength={4000}
              placeholder="Опишите шаги, которые привели к проблеме"
              onChange={(e) => setBody(e.target.value)}
            />
          </div>
          <div>
            <Button type="button" disabled={saving || !subject.trim() || !body.trim()} onClick={() => void submit()}>
              {saving ? <Loader2 className="animate-spin" /> : <Send />} Отправить
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="text-base">Мои обращения</CardTitle>
            <CardDescription>Ответ администратора приходит в этот список</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3">
          {items === null ? (
            <p className="text-sm text-muted-foreground">Загружаем…</p>
          ) : items.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <LifeBuoy className="size-4" /> Обращений пока нет — начните с формы выше.
            </p>
          ) : (
            items.map((t) => (
              <div key={t.id} className="grid gap-2 rounded-lg border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{t.subject}</span>
                  <div className="flex items-center gap-2">
                    <Badge variant={STATUS_VARIANT[t.status]}>{STATUS_LABEL[t.status]}</Badge>
                    <span className="text-xs text-muted-foreground">{fmt(t.createdAt)}</span>
                  </div>
                </div>
                <p className="text-sm whitespace-pre-wrap">{t.body}</p>
                {t.adminReply && (
                  <div className="rounded-md bg-muted/60 p-2.5 text-sm">
                    <div className="mb-1 text-xs font-medium text-muted-foreground">
                      Ответ администратора · {fmt(t.updatedAt)}
                    </div>
                    <p className="whitespace-pre-wrap">{t.adminReply}</p>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}