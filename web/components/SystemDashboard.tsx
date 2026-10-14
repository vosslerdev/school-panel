"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Cpu, Database, MemoryStick, RefreshCw, Server, Timer, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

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

/** Кольцевой индикатор: значение в процентах от максимума. */
function Ring({ percent, label, sub, color }: { percent: number; label: string; sub: string; color: string }) {
  const r = 52;
  const C = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div className="relative size-36">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="12" className="stroke-muted" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="12"
          stroke={color}
          strokeLinecap="round"
          strokeDasharray={`${(clamped / 100) * C} ${C}`}
          className="transition-[stroke-dasharray] duration-500"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-2xl font-bold">{clamped}%</div>
          <div className="text-[11px] text-muted-foreground">{label}</div>
          <div className="text-[10px] text-muted-foreground">{sub}</div>
        </div>
      </div>
    </div>
  );
}

const ringColor = (pct: number) => (pct < 50 ? "#10b981" : pct < 80 ? "#f59e0b" : "#f43f5e");

function uptime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d} д ${h} ч` : h > 0 ? `${h} ч ${m} мин` : `${m} мин`;
}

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

  const ago = data ? Math.round((Date.now() - new Date(data.updatedAt).getTime()) / 1000) : null;
  const apiOk = data ? data.api.constellation.ok && data.api.hasura.ok : null;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Система</h2>
          <p className="text-sm text-muted-foreground">
            Соединение с API, активные пользователи и нагрузка стенда. Обновление каждые 10 секунд.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={load}>
          <RefreshCw /> Обновить
        </Button>
      </div>

      {error && (
        <Card className="border-rose-300 bg-rose-50">
          <CardContent className="text-sm text-rose-700">{error}</CardContent>
        </Card>
      )}

      {data === null && !error && <Skeleton className="h-24 w-full rounded-xl" />}

      {data && (
        <>
          <div className="grid gap-3 lg:grid-cols-2">
            <Card
              className={`border-0 bg-gradient-to-br text-white shadow-md ${
                apiOk ? "from-emerald-500 to-teal-600" : "from-rose-500 to-pink-600"
              }`}
            >
              <CardContent className="grid gap-2">
                <div className="flex items-center gap-2 text-xs font-medium tracking-wide uppercase opacity-80">
                  <Database className="size-4" /> Соединение с API
                </div>
                <div className="grid gap-1.5 text-sm">
                  <div className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${data.api.constellation.ok ? "bg-white" : "bg-rose-200 animate-pulse"}`} />
                    Constellation — {data.api.constellation.ok ? "соединение стабильно" : "нет соединения"}
                    <span className="ml-auto opacity-85">{data.api.constellation.latencyMs} мс</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${data.api.hasura.ok ? "bg-white" : "bg-rose-200 animate-pulse"}`} />
                    Hasura — {data.api.hasura.ok ? "соединение стабильно" : "нет соединения"}
                    <span className="ml-auto opacity-85">{data.api.hasura.latencyMs} мс</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md">
              <CardContent className="grid gap-1">
                <div className="flex items-center gap-2 text-xs font-medium tracking-wide uppercase opacity-80">
                  <Users className="size-4" /> Активные пользователи
                </div>
                <div className="text-4xl font-bold leading-none">{data.activeUsers}</div>
                <div className="text-sm opacity-90">
                  {data.activeSessions} активных сессий · непросроченных и не отозванных
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Cpu className="size-4" /> Процессор
                </CardTitle>
                <CardDescription>{data.system.cores} ядер · нагрузка за последние ~150 мс</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-6">
                <Ring percent={data.system.cpuPercent} label="загрузка CPU" sub={`${data.system.cores} ядер`} color={ringColor(data.system.cpuPercent)} />
                <div className="grid gap-1.5 text-sm">
                  <div className="flex items-center gap-2">
                    <Activity className="text-muted-foreground size-3.5" /> Load average (1 / 5 / 15 мин):
                  </div>
                  <div className="flex gap-2 font-mono text-xs">
                    {data.system.loadAvg.map((v, i) => (
                      <span key={i} className="rounded-md border bg-muted/40 px-2 py-0.5">
                        {v}
                      </span>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MemoryStick className="size-4" /> Память
                </CardTitle>
                <CardDescription>оперативная память сервера</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-6">
                <Ring
                  percent={100 - data.system.memUsedPct}
                  label="доступно RAM"
                  sub={`${(data.system.memUsedMb / 1024).toFixed(1)} ГБ занято из ${(data.system.memTotalMb / 1024).toFixed(1)}`}
                  color={100 - data.system.memUsedPct < 20 ? "#f43f5e" : 100 - data.system.memUsedPct < 40 ? "#f59e0b" : "#10b981"}
                />
                <div className="grid gap-1.5 text-sm">
                  <div className="flex items-center gap-2">
                    <Server className="text-muted-foreground size-3.5" /> Процесс веб-клиента:
                  </div>
                  <div className="font-mono text-xs">{data.system.nodeRssMb} МБ RSS</div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="flex flex-wrap items-center gap-x-8 gap-y-2 text-sm">
              <span className="flex items-center gap-2">
                <Timer className="text-muted-foreground size-4" />
                Аптайм процесса: <b>{uptime(data.system.uptimeSec)}</b>
              </span>
              <span className="flex items-center gap-2">
                <Activity className="text-muted-foreground size-4" />
                Обновлено: {ago !== null ? `${ago} с назад` : "—"}
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                </span>
              </span>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
