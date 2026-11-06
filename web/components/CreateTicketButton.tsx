"use client";

import { Loader2, Plus, Send } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import type { Ticket } from "@/lib/tickets-shared";

export function CreateTicketButton({ onCreated }: { onCreated: (ticket: Ticket) => void }) {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setSaving(true);
    setError("");
    const response = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create", subject, body }),
    });
    const result = await response.json() as { data?: { ticket: Ticket }; errors?: { message: string }[] };
    setSaving(false);
    if (result.errors || !result.data?.ticket) {
      const message = result.errors?.map((item) => item.message).join("; ") || "Не удалось создать тикет";
      setError(message);
      return;
    }
    setSubject("");
    setBody("");
    setOpen(false);
    toast({ message: "Тикет создан", state: "success" });
    window.dispatchEvent(new Event("tickets-changed"));
    onCreated(result.data.ticket);
  };

  return (
    <>
      <Button type="button" className="w-full" onClick={() => setOpen(true)}>
        <Plus data-icon="inline-start" /> Создать тикет
      </Button>
      <Dialog open={open} onOpenChange={(value) => !saving && setOpen(value)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Создать тикет</DialogTitle>
            <DialogDescription>Опишите вопрос. Продолжить переписку можно будет в этом workspace.</DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="new-ticket-subject">Тема</Label>
              <Input
                id="new-ticket-subject"
                value={subject}
                maxLength={200}
                placeholder="Например: не открывается календарь"
                onChange={(event) => setSubject(event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-ticket-body">Что случилось</Label>
              <Textarea
                id="new-ticket-body"
                rows={6}
                value={body}
                maxLength={4000}
                placeholder="Опишите шаги, которые привели к проблеме"
                onChange={(event) => setBody(event.target.value)}
              />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>Отмена</Button>
              <Button type="submit" disabled={saving || !subject.trim() || !body.trim()}>
                {saving ? <Loader2 className="animate-spin" /> : <Send />} Создать тикет
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
