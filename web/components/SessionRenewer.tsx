"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { Spinner } from "@/components/ui/spinner";

// Access-токен живёт 15 минут, refresh — 30 дней. Когда access истёк, а refresh
// ещё жив, серверный компонент не может обновить cookie (только Route Handler),
// поэтому продление делает клиент: запрос к /api/auth/refresh и перерисовка.
export function SessionRenewer() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const res = await fetch("/api/auth/refresh", { method: "POST" });
        if (cancelled) return;
        if (res.ok) {
          router.refresh();
        } else {
          router.replace("/login");
        }
      } catch {
        if (!cancelled) router.replace("/login");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="grid place-items-center gap-3 py-24 text-sm text-muted-foreground">
      <Spinner className="size-5" />
      Восстанавливаем сессию…
    </div>
  );
}
