"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BellRing, CheckCircle2, Forward, MoreHorizontal, PlayCircle, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreateTicketButton } from "@/components/CreateTicketButton";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Menu } from "@/components/panelui/menu";
import { Skeleton } from "@/components/ui/skeleton";
import { TicketConversation } from "@/components/TicketConversation";
import type { Role } from "@/lib/jwt";
import { requestTicketList } from "@/lib/ticket-list-client";
import { TICKET_QUEUE_LABEL, TICKET_STATUS_LABEL, ticketElapsed, type Ticket, type TicketStatus } from "@/lib/tickets-shared";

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

export function AlertsBoard({ role }: { role: Role }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawStatus = searchParams.get("status");
  const status: TicketStatus | "ALL" = ["new", "in_progress", "resolved"].includes(rawStatus ?? "")
    ? rawStatus as TicketStatus
    : "ALL";
  const selectedId = Number(searchParams.get("ticket"));
  const [items, setItems] = useState<Ticket[] | null>(null);
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async (notify = true) => {
    const res = await requestTicketList(true, status);
    if (res.errors) {
      const message = res.errors.map((e) => e.message).join("; ");
      setLoadError(message);
      if (notify) toast({ message, state: "error" });
      return;
    }
    setLoadError("");
    setItems(res.data?.items ?? []);
  }, [status]);

  useEffect(() => {
    void load();
    // Realtime (SSE-мост) — мгновенное обновление, опрос остаётся страховкой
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

  const act = async (id: number, action: { reply?: string; status?: TicketStatus }) => {
    setBusy(id);
    const res = await adminApi({ action: "answer", id, ...action });
    setBusy(null);
    if (res.errors) {
      toast({ message: "Не удалось сохранить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    if (action.reply?.trim()) setReplies((current) => ({ ...current, [id]: "" }));
    toast({ message: action.reply?.trim() ? "Сообщение отправлено" : "Статус сохранён", state: "success" });
    window.dispatchEvent(new Event("tickets-changed"));
    void load();
  };

  const escalate = async (id: number) => {
    setBusy(id);
    const res = await adminApi<{ ok: boolean }>({ action: "escalate", id });
    setBusy(null);
    if (res.errors) {
      toast({ message: "Не удалось передать обращение", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    toast({ message: "Обращение передано главному администратору", state: "success" });
    window.dispatchEvent(new Event("tickets-changed"));
    const params = new URLSearchParams(searchParams.toString());
    params.delete("ticket");
    router.replace(`${pathname}${params.size ? `?${params.toString()}` : ""}`);
    void load();
  };

  const remove = async (id: number) => {
    setBusy(id);
    const res = await adminApi<{ ok: boolean }>({ action: "delete", id });
    setBusy(null);
    if (res.errors) {
      toast({ message: "Не удалось удалить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    toast({ message: "Обращение удалено", state: "success" });
    window.dispatchEvent(new Event("tickets-changed"));
    if (selectedId === id) {
      // выбранный удалён — возвращаемся к списку без ?ticket=
      const params = new URLSearchParams(searchParams.toString());
      params.delete("ticket");
      router.replace(`${pathname}${params.size ? `?${params.toString()}` : ""}`);
    }
    void load();
  };

  const open = (items ?? []).filter((ticket) => ticket.status !== "resolved").length;
  const selected = items?.find((ticket) => ticket.id === selectedId) ?? items?.[0];
  const canModerate = role === "ADMIN" || selected?.assignedToRole === "DEAN_ADMIN";
  const selectTicket = (id: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("ticket", String(id));
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <BellRing className="size-4" /> Алерты
            {open > 0 && <Badge variant="destructive">{open}</Badge>}
          </h2>
          <p className="text-sm text-muted-foreground">Выберите обращение в отдельном списке справа.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="md:hidden">
            <CreateTicketButton onCreated={(ticket) => selectTicket(ticket.id)} />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw /> Обновить
          </Button>
        </div>
      </div>

      {loadError && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          <span className="flex-1">Не удалось загрузить обращения: {loadError}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Повторить</Button>
        </div>
      )}

      {items === null ? (
        !loadError && <Skeleton className="h-[62vh] w-full rounded-xl" />
      ) : items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia><BellRing className="size-8" /></EmptyMedia>
            <EmptyTitle>Обращений нет</EmptyTitle>
            <EmptyDescription>В выбранном фильтре нет тикетов</EmptyDescription>
          </EmptyHeader>
        </Empty>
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

          <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
            <div className="grid min-w-0 gap-1">
              <h3 className="text-lg font-semibold tracking-tight break-words">{selected.subject}</h3>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                <span>{selected.authorName}</span>
                {selected.authorEmail && <span>{selected.authorEmail}</span>}
                <time dateTime={selected.createdAt}>{fmt(selected.createdAt)}</time>
                <span>Очередь: {TICKET_QUEUE_LABEL[selected.assignedToRole]}</span>
                {selected.escalatedBy && selected.escalatedAt && (
                  <span>Передал: {selected.escalatedBy} · {ticketElapsed(selected.escalatedAt)} назад</span>
                )}
                <span>
                  {selected.claimedBy && selected.claimedAt
                    ? `Взял: ${selected.claimedBy} · ${ticketElapsed(selected.claimedAt)} назад`
                    : `Не взят · ${ticketElapsed(selected.createdAt)} с создания`}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={STATUS_VARIANT[selected.status]}>{TICKET_STATUS_LABEL[selected.status]}</Badge>
              {canModerate && (
                <Menu>
                  <Menu.Trigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label="Действия с обращением"
                        disabled={busy === selected.id}
                      />
                    }
                  >
                    <MoreHorizontal />
                  </Menu.Trigger>
                  <Menu.Content align="end">
                    {selected.status !== "resolved" &&
                      (selected.status === "new" || (role === "ADMIN" && selected.assignedToRole === "DEAN_ADMIN")) && (
                        <Menu.Item onClick={() => void act(selected.id, { status: "in_progress" })}>
                          <PlayCircle /> {role === "ADMIN" ? "Взять в работу" : "В работу"}
                        </Menu.Item>
                      )}
                    {selected.status !== "resolved" && (
                      <Menu.Item
                        onClick={() =>
                          void act(selected.id, {
                            status: "resolved",
                            ...((replies[selected.id] ?? "").trim() ? { reply: replies[selected.id] } : {}),
                          })
                        }
                      >
                        <CheckCircle2 /> Завершить тикет
                      </Menu.Item>
                    )}
                    {selected.status === "resolved" && (
                      <Menu.Item onClick={() => void act(selected.id, { status: "in_progress" })}>
                        <RotateCcw /> Открыть заново
                      </Menu.Item>
                    )}
                    {role === "DEAN_ADMIN" && selected.assignedToRole === "DEAN_ADMIN" && selected.status !== "resolved" && (
                      <>
                        <Menu.Separator />
                        <Menu.Item onClick={() => void escalate(selected.id)}>
                          <Forward /> Передать главному администратору
                        </Menu.Item>
                      </>
                    )}
                    {role === "ADMIN" && (
                      <>
                        <Menu.Separator />
                        <Menu.Item
                          variant="destructive"
                          disabled={selected.status !== "resolved"}
                          onClick={() => void remove(selected.id)}
                        >
                          <Trash2 /> Удалить из списка
                          {selected.status !== "resolved" && <Menu.Description>только завершённое</Menu.Description>}
                        </Menu.Item>
                      </>
                    )}
                  </Menu.Content>
                </Menu>
              )}
            </div>
          </div>

          <TicketConversation
            ticket={selected}
            initialOwn={false}
            fill
            inputId={canModerate && selected.status !== "resolved" ? `admin-reply-${selected.id}` : undefined}
            value={replies[selected.id] ?? ""}
            sending={busy === selected.id}
            placeholder="Напишите автору обращения"
            onValueChange={canModerate && selected.status !== "resolved" ? (value) => setReplies((current) => ({ ...current, [selected.id]: value })) : undefined}
            onSend={canModerate && selected.status !== "resolved" ? () => void act(selected.id, { reply: replies[selected.id] }) : undefined}
          />
        </section>
      )}
    </div>
  );
}
