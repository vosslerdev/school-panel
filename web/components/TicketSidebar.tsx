"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LifeBuoy, MessageSquare } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { CreateTicketButton } from "@/components/CreateTicketButton";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import type { Role } from "@/lib/jwt";
import { TICKET_QUEUE_LABEL, TICKET_STATUS_LABEL, ticketElapsed, type Ticket, type TicketStatus } from "@/lib/tickets-shared";

export function TicketSidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const enabled = pathname === "/alerts" || pathname === "/help/ticket";
  const isAdmin = role === "ADMIN" || role === "DEAN_ADMIN";
  const rawStatus = searchParams.get("status");
  const status: TicketStatus | "ALL" = ["new", "in_progress", "resolved"].includes(rawStatus ?? "")
    ? rawStatus as TicketStatus
    : "ALL";
  const selectedId = Number(searchParams.get("ticket"));
  const [items, setItems] = useState<Ticket[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!enabled) return;
    const response = await fetch(isAdmin ? "/api/tickets/admin" : "/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "list", status }),
    });
    const payload = await response.json() as { data?: { items: Ticket[] }; errors?: { message: string }[] };
    if (payload.errors) {
      setError(payload.errors.map((item) => item.message).join("; "));
      return;
    }
    setError("");
    setItems(payload.data?.items ?? []);
  }, [enabled, isAdmin, status]);

  useEffect(() => {
    void load();
    // Realtime (SSE-мост) присылает "tickets-changed" сразу после изменений;
    // редкий опрос остаётся страховкой на случай недоступности стрима
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 15000);
    window.addEventListener("tickets-changed", load);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("tickets-changed", load);
    };
  }, [load]);

  if (!enabled) return null;

  const ticketHref = (id: number) => {
    const params = new URLSearchParams();
    params.set("ticket", String(id));
    if (isAdmin && status !== "ALL") params.set("status", status);
    return `${pathname}?${params.toString()}`;
  };

  return (
    <Sidebar side="right" collapsible="none" className="sticky top-0 hidden h-svh self-start md:flex" aria-label="Тикеты поддержки">
      <SidebarHeader className="gap-3 border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-1 pt-1">
          <span className="grid size-7 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
            <LifeBuoy className="size-4" />
          </span>
          <div>
            <div className="text-sm font-semibold">Поддержка</div>
            <div className="text-xs text-muted-foreground">Тикеты и переписка</div>
          </div>
        </div>
        <CreateTicketButton onCreated={(ticket) => router.push(ticketHref(ticket.id))} />
      </SidebarHeader>

      <SidebarContent>
        {isAdmin && (
          <SidebarGroup className="border-b border-sidebar-border">
            <SidebarGroupContent className="grid gap-2 px-2">
              <Label htmlFor="ticket-sidebar-status">Статус</Label>
              <Select
                value={status}
                onValueChange={(value) => {
                  const params = new URLSearchParams(searchParams.toString());
                  if (value === "ALL") params.delete("status");
                  else params.set("status", value);
                  params.delete("ticket");
                  router.push(`${pathname}${params.size ? `?${params.toString()}` : ""}`);
                }}
              >
                <SelectTrigger id="ticket-sidebar-status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Все обращения</SelectItem>
                  <SelectItem value="new">Новые</SelectItem>
                  <SelectItem value="in_progress">В работе</SelectItem>
                  <SelectItem value="resolved">Решённые</SelectItem>
                </SelectContent>
              </Select>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        <SidebarGroup>
          <SidebarGroupLabel>Тикеты</SidebarGroupLabel>
          <SidebarGroupContent>
            {error && <p className="px-2 text-xs text-destructive">{error}</p>}
            <SidebarMenu>
              {items === null ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <SidebarMenuItem key={index}><Skeleton className="h-16 w-full" /></SidebarMenuItem>
                ))
              ) : items.length === 0 ? (
                <p className="px-2 py-3 text-xs text-muted-foreground">В этом списке обращений нет.</p>
              ) : (
                items.map((ticket) => {
                  const preview = ticket.messages.at(-1)?.body ?? ticket.body;
                  return (
                    <SidebarMenuItem key={ticket.id}>
                      <SidebarMenuButton asChild isActive={selectedId === ticket.id} className="h-auto items-start py-2.5">
                        <Link href={ticketHref(ticket.id)} scroll={false}>
                          <MessageSquare className="mt-0.5" />
                          <span className="min-w-0 flex-1 whitespace-normal">
                            <span className="block truncate font-medium">{ticket.subject}</span>
                            <span className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{preview}</span>
                            <span className="mt-1 block text-[11px] text-muted-foreground">
                              {TICKET_STATUS_LABEL[ticket.status]} · {TICKET_QUEUE_LABEL[ticket.assignedToRole]}
                              {isAdmin &&
                                (ticket.claimedBy && ticket.claimedAt
                                  ? ` · взял ${ticket.claimedBy} · ${ticketElapsed(ticket.claimedAt)} назад`
                                  : ` · не взят · ${ticketElapsed(ticket.createdAt)} с создания`)}
                            </span>
                          </span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
