"use client";

import type { Ticket, TicketStatus } from "@/lib/tickets-shared";

interface TicketListResponse {
  data?: { items: Ticket[] };
  errors?: { message: string }[];
}

const inFlight = new Map<string, Promise<TicketListResponse>>();

export function requestTicketList(
  admin: boolean,
  status: TicketStatus | "ALL",
): Promise<TicketListResponse> {
  const url = admin ? "/api/tickets/admin" : "/api/tickets";
  const body = JSON.stringify({ action: "list", ...(admin ? { status } : {}) });
  const key = `${url}:${body}`;
  const existing = inFlight.get(key);
  if (existing) return existing;

  const request = fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  })
    .then((response) => response.json() as Promise<TicketListResponse>)
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, request);
  return request;
}
