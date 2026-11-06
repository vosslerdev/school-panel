"use client";

import { useCallback, useEffect, useState } from "react";

export function useActiveTicketCount(enabled: boolean): number {
  const [count, setCount] = useState(0);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/tickets/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "active_count" }),
      });
      const payload = await response.json() as { data?: { count?: number } };
      if (response.ok && typeof payload.data?.count === "number") setCount(payload.data.count);
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void load();
    // Мгновенно — по событию SSE-моста; опрос редкий, как страховка
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 15000);
    window.addEventListener("tickets-changed", load);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("tickets-changed", load);
    };
  }, [enabled, load]);

  return enabled ? count : 0;
}
