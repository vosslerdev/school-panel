"use client";

import { useCallback, useEffect, useState } from "react";
import { Cpu, MemoryStick, RefreshCw, Timer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PaymentSummaryCard } from "@/components/payment-summary-card";
import { ProgressCard } from "@/components/progress-card";

interface SystemData {
  api: { constellation: { ok: boolean; latencyMs: number }; hasura: { ok: boolean; latencyMs: number } };
  activeUsers: number;
  activeSessions: number;
  system: {
    cpuPercent: number;
    cores: number;
    loadAvg: number[];
    memUsedPct: number;
    memUsedMb: number;
    memTotalMb: number;
    nodeRssMb: number;
    uptimeSec: number;
  };
  updatedAt: string;
}

function uptimeLabel(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d} д ${h} ч` : h > 0 ? `${h} ч ${m} мин` : `${m} мин`;
}

/** Системный дашборд администратора: ресурсы сервера и состояние сервисов
 *  на карточках прогресса (dashboardcn) с автообновлением раз в 10 секунд. */
export function SystemDashboard() {
  const [data, setData] = useState<SystemData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    void fetch("/api/system", { cache: "no-store" })
      .then((r) => r.json())
      .then((res: { data?: SystemData; errors?: { message: string }[] }) => {
        if (res.errors) setError(res.errors.map((e) => e.message).join("; "));
        else {
          setError(null);
          setData(res.data ?? null);
        }
      })
      .catch(() => setError("Не удалось получить метрики"));
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, [load]);

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-48 rounded-xl" />
        ))}
      </div>
    );
  }

  const { system, api } = data;
  const servicesOk = api.constellation.ok && api.hasura.ok;
  const cpuColor = system.cpuPercent > 80 ? "#f43f5e" : "#3b82f6";
  const memColor = system.memUsedPct > 80 ? "#f43f5e" : "#8b5cf6";

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Система</h2>
          <p className="text-sm text-muted-foreground">
            Ресурсы сервера и состояние сервисов — обновляется каждые 10 секунд.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={load}>
          <RefreshCw /> Обновить
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <ProgressCard
          title="Процессор"
          icon={<Cpu />}
          value={Math.round(system.cpuPercent)}
          max={100}
          label="% загрузки"
          detail={`${system.cores} ядер · load ${system.loadAvg.map((l) => l.toFixed(1)).join(" ")}`}
          color={cpuColor}
        />
        <ProgressCard
          title="Память"
          icon={<MemoryStick />}
          value={Math.round(system.memUsedPct)}
          max={100}
          label="% занято"
          detail={`${system.memUsedMb} / ${system.memTotalMb} МБ`}
          color={memColor}
        />
        <ProgressCard
          title="Аптайм сервиса"
          icon={<Timer />}
          value={Math.min(100, Math.round((system.uptimeSec / (30 * 86400)) * 100))}
          max={100}
          label="от 30 дней"
          detail={uptimeLabel(system.uptimeSec)}
          color="#10b981"
        />
      </div>

      <PaymentSummaryCard
        color="#3b82f6"
        metricLabel="Активные пользователи"
        value={data.activeUsers}
        progress={Math.round(
          (data.activeSessions / Math.max(1, data.activeUsers)) * 10
        )}
        progressLabel={`${data.activeSessions} сессий`}
        legend={[
          { label: "Пользователи" },
          { label: "Сессии", color: "var(--muted)" },
        ]}
        title="Состояние сервисов"
        rows={[
          {
            label: "Constellation",
            value: api.constellation.ok ? `${api.constellation.latencyMs} мс` : "недоступен",
          },
          {
            label: "Hasura",
            value: api.hasura.ok ? `${api.hasura.latencyMs} мс` : "недоступен",
          },
          { label: "Память Node", value: `${system.nodeRssMb} МБ` },
          { label: "Обновлено", value: new Date(data.updatedAt).toLocaleTimeString("ru-RU") },
        ]}
        status={servicesOk ? "Все сервисы в норме" : "Деградация сервисов"}
        action={{ label: "Проверить ещё раз", onClick: load }}
      />
    </div>
  );
}
