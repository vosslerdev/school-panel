"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Loader2, SendHorizontal } from "lucide-react";
import { NotFound } from "@/components/panelui/not-found";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

// Глобальная 404: «404» из точек на canvas (panelui NotFound, эффект scatter —
// точки разлетаются от курсора), «На главную» и репорт, который одним кликом
// уходит тикетом поддержки (support_ticket) через /api/tickets.

export default function NotFoundPage() {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const report = async () => {
    setSending(true);
    const where = `${window.location.pathname}${window.location.search}`;
    const body = [
      "Автоматическое обращение со страницы 404.",
      "",
      `Адрес: ${where}`,
      `Откуда перешли: ${document.referrer || "неизвестно"}`,
      `Браузер: ${navigator.userAgent}`,
      `Время: ${new Date().toLocaleString("ru-RU")}`,
    ].join("\n");
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", subject: `404: ${where}`.slice(0, 200), body }),
      });
      const json = (await res.json()) as { errors?: { message: string }[] };
      if (json.errors) {
        throw new Error(json.errors.map((e) => e.message).join("; "));
      }
      setSent(true);
      toast({ message: "Тикет отправлен администратору", state: "success" });
    } catch (e) {
      toast({
        message: "Не удалось отправить тикет",
        state: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-muted/40 p-6">
      <NotFound backdrop className="w-full max-w-xl">
        <NotFound.Code effect="scatter" color="primary" label="Ошибка 404" />
        <NotFound.Title as="h1">Мы всюду посмотрели</NotFound.Title>
        <NotFound.Description>
          Такой страницы нет. Проверьте адрес или вернитесь на главную — ошибку можно сообщить
          администратору одним нажатием.
        </NotFound.Description>
        <NotFound.Actions>
          <Button asChild size="lg">
            <Link href="/">На главную</Link>
          </Button>
          <Button variant="outline" size="lg" disabled={sending || sent} onClick={() => void report()}>
            {sending ? <Loader2 className="animate-spin" /> : sent ? <Check /> : <SendHorizontal />}
            {sent ? "Отправлено" : "Сообщить о проблеме"}
          </Button>
        </NotFound.Actions>
      </NotFound>
    </main>
  );
}
