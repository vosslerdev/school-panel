import os from "node:os";
import { NextRequest, NextResponse } from "next/server";
import { performance } from "node:perf_hooks";

import { getSession } from "@/lib/session";
import { gqlAdmin } from "@/lib/graphql";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const ENDPOINT = process.env.GRAPHQL_ENDPOINT ?? "http://localhost:8000/v1/graphql";
const ADMIN_SECRET = process.env.GRAPHQL_ADMIN_SECRET ?? "";

interface Probe {
  ok: boolean;
  latencyMs: number;
}

async function probe(fn: () => Promise<unknown>): Promise<Probe> {
  const t0 = performance.now();
  try {
    await fn();
    return { ok: true, latencyMs: Math.round(performance.now() - t0) };
  } catch {
    return { ok: false, latencyMs: Math.round(performance.now() - t0) };
  }
}

function cpuTimes(): { busy: number; total: number } {
  let busy = 0;
  let total = 0;
  for (const cpu of os.cpus()) {
    const t = cpu.times;
    const coreBusy = t.user + t.nice + t.sys + t.irq;
    busy += coreBusy;
    total += coreBusy + t.idle;
  }
  return { busy, total };
}

export async function GET(_req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ errors: [{ message: "Не авторизован" }] }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ errors: [{ message: "Недостаточно прав" }] }, { status: 403 });
  }

  // Несколько открытых вкладок опрашивают метрики каждую пару секунд —
  // ответ на TTL переиспользуется, чтобы не долбить Constellation.
  const cached = CACHE.until > Date.now() ? CACHE.body : null;
  if (cached) {
    return NextResponse.json(cached, { headers: { "Cache-Control": "no-store", "X-Metrics-Cache": "hit" } });
  }

  const body = await collect();
  CACHE.body = body;
  CACHE.until = Date.now() + CACHE_TTL_MS;
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store", "X-Metrics-Cache": "miss" } });
}

type Metrics = Record<string, unknown>;

const CACHE_TTL_MS = 5_000;
const CACHE: { until: number; body: Metrics | null } = { until: 0, body: null };

async function collect(): Promise<Metrics> {
  // CPU считается по дельте счётчиков ядер — нужен короткий интервал замера
  const cpu1 = cpuTimes();
  const sessionsQuery = gqlAdmin<{ items: { user_id: number }[] }>(
    `query Active($now: timestamptz!) {
  items: auth_session(where: { revoked_at: { _is_null: true }, expires_at: { _gt: $now } }) { user_id }
}`,
    { now: new Date().toISOString() },
  ).catch(() => ({ errors: [{ message: "нет соединения" }] }));
  const [constellation, hasura, sessionsRes] = await Promise.all([
    probe(() =>
      fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-hasura-admin-secret": ADMIN_SECRET },
        body: JSON.stringify({ query: "{ __typename }" }),
      }).then((r) => {
        if (!r.ok) throw new Error("constellation not ok");
      }),
    ),
    probe(() => fetch("http://localhost:8080/v1/graphql").then((r) => {
      if (!r.ok) throw new Error("hasura not ok");
    })),
    sessionsQuery,
    sleep(150),
  ]);
  const cpu2 = cpuTimes();
  const cpuDelta = cpu2.total - cpu1.total;
  const cpuPercent = cpuDelta > 0 ? Math.min(100, Math.max(0, Math.round(((cpu2.busy - cpu1.busy) / cpuDelta) * 100))) : 0;

  const sessionRows = (sessionsRes as { data?: { items?: { user_id: number }[] } }).data?.items ?? [];
  const activeSessions = sessionRows.length;
  const activeUsers = new Set(sessionRows.map((s) => s.user_id)).size;

  const memTotal = os.totalmem();
  const memFree = os.freemem();
  const mb = (b: number) => Math.round(b / 1024 / 1024);

  return {
    api: { constellation, hasura },
    activeUsers,
    activeSessions,
    system: {
      cpuPercent,
      cores: os.cpus().length,
      loadAvg: os.loadavg().map((v) => Math.round(v * 100) / 100),
      memUsedPct: Math.round(((memTotal - memFree) / memTotal) * 100),
      memUsedMb: mb(memTotal - memFree),
      memTotalMb: mb(memTotal),
      nodeRssMb: mb(process.memoryUsage().rss),
      uptimeSec: Math.round(process.uptime()),
    },
    updatedAt: new Date().toISOString(),
  };
}
