import { NextRequest, NextResponse } from "next/server";

import { sessionActor, writeAudit } from "@/lib/audit";
import { blockedMinutes, clientIp, maxAttempts, noteFailure } from "@/lib/attempt-limit";
import { getSession } from "@/lib/session";
import {
  bindDevice,
  createInvitation,
  listDevices,
  listInvitations,
  revokeDevice,
} from "@/lib/devices";

interface GqlError {
  message: string;
}

// bind — публичный эндпоинт: код шестизначный (10^6 вариантов), поэтому без
// лимита он перебирается за время жизни приглашения. Два бакета: по IP и
// общий на эндпоинт — подменой X-Forwarded-For пер-IP лимит не обходится.
const BIND_ATTEMPT_LIMIT = 10;
const BIND_GLOBAL_LIMIT = 100;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const action: string = body.action ?? "";

  // bind — публичный эндпоинт для мобильного клиента (P0 п.11)
  if (action === "bind") {
    const attemptKeys = [`bind|${clientIp(req)}`, "bind|__global__"];
    const limits: Record<string, number> = {
      "bind|__global__": BIND_GLOBAL_LIMIT,
    };
    if (attemptKeys.some((k) => maxAttempts(k, limits[k] ?? BIND_ATTEMPT_LIMIT, ATTEMPT_WINDOW_MS))) {
      const wait = blockedMinutes(
        attemptKeys.map((k) => ({ key: k, limit: limits[k] ?? BIND_ATTEMPT_LIMIT })),
        ATTEMPT_WINDOW_MS,
      );
      return NextResponse.json(
        { errors: [{ message: `Слишком много попыток привязки. Подождите ${wait} мин.` }] },
        { status: 429 },
      );
    }
    try {
      const result = await bindDevice(
        String(body.code ?? ""),
        String(body.device_uid ?? ""),
        String(body.public_key ?? ""),
      );
      return NextResponse.json({ data: result });
    } catch (e) {
      attemptKeys.forEach((k) => noteFailure(k, ATTEMPT_WINDOW_MS));
      return NextResponse.json({
        errors: [{ message: e instanceof Error ? e.message : String(e) }],
      });
    }
  }

  // остальные действия — только администратор
  const session = await getSession();
  if (!session || (session.role !== "ADMIN" && session.role !== "DEAN_ADMIN")) {
    return NextResponse.json({ errors: [{ message: "Доступ только для администратора" }] }, { status: 403 });
  }

  try {
    switch (action) {
      case "list":
        return NextResponse.json({
          data: { devices: await listDevices(), invitations: await listInvitations() },
        });
      case "invite": {
        if (!body.teacher_id) {
          return NextResponse.json({ errors: [{ message: "teacher_id обязателен" }] });
        }
        const invitation = await createInvitation(Number(body.teacher_id));
        await writeAudit(sessionActor(session), {
          action: "device_invite",
          entity: "teacher",
          entityId: Number(body.teacher_id),
          summary: `Приглашение устройства (код выдан, показывается один раз)`,
        });
        return NextResponse.json({ data: invitation });
      }
      case "revoke": {
        await revokeDevice(Number(body.id));
        await writeAudit(sessionActor(session), {
          action: "device_revoke",
          entity: "device",
          entityId: Number(body.id),
          summary: "Устройство отозвано",
        });
        return NextResponse.json({ data: { ok: true } });
      }
      default:
        return NextResponse.json({ errors: [{ message: "Неизвестное действие" }] });
    }
  } catch (e) {
    return NextResponse.json({
      errors: [{ message: e instanceof Error ? e.message : String(e) }] as GqlError[],
    });
  }
}
