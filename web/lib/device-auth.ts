import "server-only";

import { NextRequest, NextResponse } from "next/server";

import { verifyDeviceSignature } from "@/lib/devices";
import { gql, gqlAdmin, Runner } from "@/lib/graphql";
import { getSession, type Session } from "@/lib/session";

// Кто выполняет запрос к кабинету преподавателя (P0 п.11–12).
//
// У мобильного клиента нет пользовательского JWT: Constellation такие
// запросы не принимает, поэтому его роль играет подпись устройства.
// Заголовки X-Device-Uid / X-Timestamp / X-Signature проверяются здесь, а
// запросы к данным выполняются от admin secret — но уже с явной фильтрацией
// по преподавателю из привязки устройства (teacher_id приходит не из тела
// запроса, а с сервера), поэтому границы доступа те же, что у роли TEACHER.
//
// Веб-клиент приходит с cookie-сессией: там роль даёт access-токен, а
// ограничения задают permissions роли в Hasura metadata.

export interface Caller {
  role: "TEACHER" | "ADMIN";
  /** app_user.id == teacher.id преподавателя */
  id: number;
  /** источник: подпись устройства или сессия веб-клиента */
  via: "device" | "session";
}

export type CallerResult =
  /** сессия есть только у веб-клиента: по устройству её нет, и в журнал действий пишем без неё */
  | { ok: true; caller: Caller; run: Runner; session?: Session }
  | { ok: false; response: NextResponse };

export function deny(message: string, status: number): CallerResult {
  return {
    ok: false,
    response: NextResponse.json({ errors: [{ message }] }, { status }),
  };
}

function denied(message: string): CallerResult {
  return { ok: false, response: NextResponse.json({ errors: [{ message }] }) };
}

/**
 * Определяет преподавателя по подписи устройства, иначе — по сессии.
 * Ошибки подписи (окно метки времени, неверная подпись) возвращаются
 * клиенту как есть: устройство должно понять, что его отозвали.
 */
export async function requireTeacherCaller(req: NextRequest): Promise<CallerResult> {
  const deviceUid = req.headers.get("x-device-uid");
  const timestamp = req.headers.get("x-timestamp");
  const signature = req.headers.get("x-signature");
  // Nonce обязателен (P0 п.12): в 5-минутном окне подписи без него запрос
  // можно было бы проиграть. Клиент не подлежит обратно совместимости —
  // мобильный клиент и сервер обновляются вместе.
  const nonce = req.headers.get("x-nonce");

  if (deviceUid) {
    if (!timestamp || !signature) return denied("Подпись устройства передана не полностью");
    if (!nonce) return denied("Заголовок X-Nonce отсутствует — защита от повтора подписи");

    let device;
    try {
      device = await verifyDeviceSignature(deviceUid, timestamp, signature, nonce);
    } catch (e) {
      return denied(e instanceof Error ? e.message : String(e));
    }
    if (!device) {
      return {
        ok: false,
        response: NextResponse.json(
          { errors: [{ message: "Устройство не привязано или отозвано" }] },
          { status: 401 },
        ),
      };
    }
    return {
      ok: true,
      caller: { role: "TEACHER", id: device.teacher_id, via: "device" },
      run: gqlAdmin,
    };
  }

  const session = await getSession();
  if (!session) return deny("Не авторизован", 401);
  if (session.role !== "TEACHER" && session.role !== "ADMIN") {
    return deny("Недостаточно прав", 403);
  }
  return {
    ok: true,
    caller: { role: session.role, id: session.id, via: "session" },
    run: gql,
    session,
  };
}