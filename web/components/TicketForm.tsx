"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LifeBuoy, RefreshCw } from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateTicketButton } from "@/components/CreateTicketButton";
import { TicketConversation } from "@/components/TicketConversation";
import { requestTicketList } from "@/lib/ticket-list-client";
import { TICKET_QUEUE_LABEL, type Ticket } from "@/lib/tickets-shared";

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

export function TicketForm() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedId = Number(searchParams.get("ticket"));
  const [items, setItems] = useState<Ticket[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [replying, setReplying] = useState<number | null>(null);

  const load = useCallback(async (notify = true) => {
    const res = await requestTicketList(false, "ALL");
    if (res.errors) {
      const message = res.errors.map((e) => e.message).join("; ");
      setLoadError(message);
      if (notify) toast({ message, state: "error" });
      return;
    }
    setLoadError("");
    setItems(res.data?.items ?? []);
  }, []);

  useEffect(() => {
    void load();
    // Realtime (SSE-мост) присылает "tickets-changed" сразу после чужой реплики;
    // редкий опрос остаётся страховкой на случай недоступности стрима
    const onTicketsChanged = () => void load(false);
    window.addEventListener("tickets-changed", onTicketsChanged);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(false);
    }, 15000);
    return () => {
      window.removeEventListener("tickets-changed", onTicketsChanged);
      window.clearInterval(timer);
    };
  }, [load]);

  const reply = async (ticketId: number) => {
    setReplying(ticketId);
    const res = await ticketsApi({ action: "reply", id: ticketId, body: replies[ticketId] ?? "" });
    setReplying(null);
    if (res.errors) {
      toast({ message: "Не удалось отправить сообщение", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    setReplies((current) => ({ ...current, [ticketId]: "" }));
    toast({ message: "Сообщение отправлено", state: "success" });
    window.dispatchEvent(new Event("tickets-changed"));
    void load();
  };

  const selected = items?.find((ticket) => ticket.id === selectedId) ?? items?.[0];
  const selectTicket = (id: number) => router.push(`${pathname}?ticket=${id}`);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-row flex-wrap items-start justify-between gap-3 pb-4">
        <div>
          <h1 className="text-base font-semibold">Мои обращения</h1>
          <p className="text-sm text-muted-foreground">Тикеты находятся в отдельном списке справа. Переписка обновляется автоматически.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="md:hidden"><CreateTicketButton onCreated={(ticket) => selectTicket(ticket.id)} /></div>
          <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw data-icon="inline-start" /> Обновить
          </Button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        {loadError && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
            <span className="flex-1">Не удалось загрузить обращения: {loadError}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Повторить</Button>
          </div>
        )}
        {items === null ? (
          !loadError && <Skeleton className="h-[62vh] w-full rounded-xl" />
        ) : items.length === 0 ? (
          <div className="grid justify-items-center gap-3 rounded-xl border border-dashed px-4 py-10 text-center">
            <LifeBuoy className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Обращений пока нет. Создайте тикет в списке справа.</p>
          </div>
        ) : selected && (
          <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-4" aria-label={`Обращение ${selected.subject}`}>
            <select
              aria-label="Выбрать тикет"
              className="h-9 w-full rounded-md border bg-background px-3 text-sm md:hidden"
              value={selected.id}
              onChange={(event) => selectTicket(Number(event.target.value))}
            >
              {items.map((ticket) => <option key={ticket.id} value={ticket.id}>{ticket.subject}</option>)}
            </select>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight break-words">{selected.subject}</h2>
                <time className="text-xs text-muted-foreground" dateTime={selected.createdAt}>{fmt(selected.createdAt)}</time>
                <span className="block text-xs text-muted-foreground">
                  Очередь: {TICKET_QUEUE_LABEL[selected.assignedToRole]}
                  {selected.escalatedBy ? ` · передал ${selected.escalatedBy}` : ""}
                </span>
              </div>
              <Badge variant={STATUS_VARIANT[selected.status]}>{STATUS_LABEL[selected.status]}</Badge>
            </div>

            <TicketConversation
              ticket={selected}
              initialOwn
              fill
              inputId={selected.status === "resolved" ? undefined : `ticket-reply-${selected.id}`}
              value={replies[selected.id] ?? ""}
              sending={replying === selected.id}
              placeholder="Уточните детали или напишите администратору"
              onValueChange={selected.status === "resolved" ? undefined : (value) => setReplies((current) => ({ ...current, [selected.id]: value }))}
              onSend={selected.status === "resolved" ? undefined : () => void reply(selected.id)}
            />
          </section>
        )}
      </div>
    </div>
  );
}
