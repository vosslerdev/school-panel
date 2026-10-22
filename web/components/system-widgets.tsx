"use client"

import * as React from "react"

import { PaymentSummaryCard } from "@/components/payment-summary-card"
import { ProgressCard } from "@/components/progress-card"

interface Probe {
  ok: boolean;
  latencyMs: number;
}

export interface SystemData {
  api: { constellation: Probe; hasura: Probe };
  zitadel: Probe;
  postgres: {
    ok: boolean;
    latencyMs: number;
    connections: number;
    activeQueries: number;
    deadlocks: number;
    cacheHitPct: number;
    dbSizeMb: number;
  };
  graphqlErrors: number;
  activeUsers: number;
  activeSessions: number;
}

/** Метрики /api/system: обновление раз в 10 секунд. */
function useSystemData(): SystemData | null {
  const [data, setData] = React.useState<SystemData | null>(null);

  React.useEffect(() => {
    const load = () =>
      fetch("/api/system", { cache: "no-store" })
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json() as Promise<SystemData>;
        })
        .then((metrics) => setData(metrics))
        .catch(() => undefined);
    load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, []);

  return data;
}

const serviceLabel = (p: Probe): string =>
  p.ok ? `${p.latencyMs} мс` : "недоступен";

/** Здоровье всех сервисов стенда: Zitadel, Constellation, Hasura. */
export function ServicesWidget({ className }: { className?: string }) {
  const data = useSystemData();
  const probes = data
    ? [data.zitadel, data.api.constellation, data.api.hasura]
    : [];
  const ok = probes.filter((p) => p.ok).length;

  return (
    <PaymentSummaryCard
      className={className}
      color="#3b82f6"
      metricLabel="Здоровье сервисов"
      value={data ? ok : 0}
      progress={data ? Math.round((ok / 3) * 100) : 0}
      progressLabel={data ? `${ok} из 3 в норме` : "измеряем…"}
      title="Доступность и отклик"
      rows={[
        { label: "Zitadel (SSO)", value: data ? serviceLabel(data.zitadel) : "…" },
        { label: "Constellation (GraphQL)", value: data ? serviceLabel(data.api.constellation) : "…" },
        { label: "Hasura (metadata)", value: data ? serviceLabel(data.api.hasura) : "…" },
        { label: "PostgreSQL", value: data ? (data.postgres.ok ? `${data.postgres.latencyMs} мс` : "недоступен") : "…" },
      ]}
      status={data ? (ok === 3 && data.postgres.ok ? "Все сервисы в норме" : "Деградация сервисов") : undefined}
    />
  );
}

/** Подключения и кэш PostgreSQL. */
export function DatabaseWidget({ className }: { className?: string }) {
  const data = useSystemData();
  const pg = data?.postgres;

  return (
    <ProgressCard
      className={className}
      title="Подключения к PostgreSQL"
      icon={<DatabaseGlyph />}
      value={pg?.connections ?? 0}
      max={100}
      label="активных соединений"
      detail={pg ? `${pg.activeQueries} выполняются · кэш ${pg.cacheHitPct}%` : "…"}
      color="#8b5cf6"
    />
  );
}

/** Счётчики сбоев: ошибки GraphQL в BFF, дедлоки и размер базы. */
export function ErrorsWidget({ className }: { className?: string }) {
  const data = useSystemData();

  return (
    <PaymentSummaryCard
      className={className}
      color="#f43f5e"
      metricLabel="Сбои и состояние базы"
      value={data ? data.graphqlErrors + (data.postgres?.deadlocks ?? 0) : 0}
      progress={data?.postgres.cacheHitPct ?? 0}
      progressLabel={data ? `кэш БД ${data.postgres.cacheHitPct}%` : "…"}
      title="Ошибки с последнего старта сервера"
      rows={[
        { label: "Ошибки GraphQL (BFF)", value: data?.graphqlErrors ?? 0 },
        { label: "Дедлоки PostgreSQL", value: data?.postgres.deadlocks ?? 0 },
        { label: "Размер базы", value: data ? `${data.postgres.dbSizeMb} МБ` : "…" },
        { label: "Активные запросы SQL", value: data?.postgres.activeQueries ?? 0 },
      ]}
      status={data ? (data.graphqlErrors === 0 && data.postgres.deadlocks === 0 ? "Сбоев нет" : "Есть сбои") : undefined}
    />
  );
}

function DatabaseGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5v14a9 3 0 0 0 18 0V5" />
      <path d="M3 12a9 3 0 0 0 18 0" />
    </svg>
  );
}
