import { NextRequest, NextResponse } from "next/server";

import { sessionActor, writeAudit } from "@/lib/audit";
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

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const action: string = body.action ?? "";

  // bind — публичный эндпоинт для мобильного клиента (P0 п.11)
  if (action === "bind") {
    try {
      const result = await bindDevice(
        String(body.code ?? ""),
        String(body.device_uid ?? ""),
        String(body.public_key ?? ""),
      );
      return NextResponse.json({ data: result });
    } catch (e) {
      return NextResponse.json({
        errors: [{ message: e instanceof Error ? e.message : String(e) }],
      });
    }
  }

  // остальные действия — только администратор
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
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
