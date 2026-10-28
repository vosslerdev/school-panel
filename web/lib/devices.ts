import "server-only";

import { createHash, randomInt } from "node:crypto";
import { ed25519 } from "@noble/curves/ed25519.js";

import { gql, gqlAdmin } from "@/lib/graphql";

// Привязка устройств мобильного клиента (P0 п.11–12).
// Допущения протокола (на согласовании): код — 6 цифр, живёт 15 минут,
// одноразовый, хранится только хеш; одно устройство на преподавателя
// (device.id = teacher.id); подпись Ed25519 над строкой `${uid}:${ts}`,
// окно доверия метки времени — 5 минут. Подробности — CHANGELOG/AGENTS.
//
// Два сценария идут от admin secret (gqlAdmin), а не от роли пользователя:
// bind и verify_device. Пользовательского JWT у мобильного клиента нет —
// его роль играет проверенная подпись устройства. Схема совпадает со входом
// на веб-клиенте: сначала проверяем учётные данные сами, затем обращаемся
// к данным от имени сервера. Административные сценарии (list, invite,
// revoke) идут от роли ADMIN или DEAN_ADMIN — там JWT есть, и permissions
// ограничивают DEAN_ADMIN преподавателями его деканата.
//
// Особенность Constellation 0.7.1: select с where/limit возвращает МАССИВ
// (в Hasura при limit: 1 приходит объект), поэтому одиночные строки берём
// как row[0]. Селекторы *_by_pk возвращают объект как обычно.

const CODE_TTL_MIN = 15;
const SIGNATURE_WINDOW_SEC = 300;
const NONCE_TTL_SEC = 600;

const DEVICE_BUSY =
  "У преподавателя уже привязано другое устройство — отзовите его и создайте новый код";

/** Уже привязан ли преподавателю какой-либо аппарат (device.id = teacher.id). */
async function teacherDeviceExists(teacherId: number): Promise<boolean> {
  const res = await gqlAdmin<{ row: { id: number }[] }>(
    `query T($id: Int!) { row: device(where: { id: { _eq: $id } }, limit: 1) { id } }`,
    { id: teacherId },
  );
  if (res.errors) throw new Error(res.errors.map((e) => e.message).join("; "));
  return (res.data?.row.length ?? 0) > 0;
}

function sha256Hex(v: string): string {
  return createHash("sha256").update(v).digest("hex");
}

export interface DeviceRow {
  id: number;
  device_uid: string;
  created_at?: string;
  teacher: { name: string; app_user?: { email: string } | null };
}

export async function listDevices(): Promise<DeviceRow[]> {
  const res = await gql<{ items: DeviceRow[] }>(
    `query Devices {
  items: device(order_by: { id: asc }) {
    id device_uid
    teacher { name }
  }
}`,
  );
  if (res.errors || !res.data) throw new Error(res.errors?.map((e) => e.message).join("; "));
  return res.data.items;
}

export interface InvitationRow {
  id: number;
  teacher_id: number;
  expires_at: string;
  teacher: { name: string };
}

export async function listInvitations(): Promise<InvitationRow[]> {
  const res = await gql<{ items: InvitationRow[] }>(
    `query Invitations {
  items: device_invitation(
    where: { used_at: { _is_null: true }, expires_at: { _gt: "now()" } }
    order_by: { expires_at: desc }
  ) {
    id teacher_id expires_at
    teacher { name }
  }
}`,
  );
  if (res.errors || !res.data) throw new Error(res.errors?.map((e) => e.message).join("; "));
  return res.data.items;
}

/** Приглашение: одноразовый 6-значный код для передачи преподавателю. */
export async function createInvitation(teacherId: number): Promise<{ code: string; expires_at: string }> {
  // погасить прежние активные приглашения преподавателя
  await gql(
    `mutation Clean($t: Int!) {
  delete_device_invitation(where: { teacher_id: { _eq: $t }, used_at: { _is_null: true } }) { affected_rows }
}`,
    { t: teacherId },
  );

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const res = await gql<{ row: { expires_at: string } }>(
    `mutation I($t: Int!, $h: String!, $e: timestamptz!) {
  row: insert_device_invitation_one(
    object: { teacher_id: $t, code_hash: $h, expires_at: $e }
  ) { expires_at }
}`,
    { t: teacherId, h: sha256Hex(code), e: new Date(Date.now() + CODE_TTL_MIN * 60_000).toISOString() },
  );
  if (res.errors || !res.data) throw new Error(res.errors?.map((e) => e.message).join("; "));
  return { code, expires_at: res.data.row.expires_at };
}

export async function revokeDevice(deviceId: number): Promise<void> {
  const res = await gql<{ delete_device_by_pk: { id: number } | null }>(
    `mutation R($id: Int!) { delete_device_by_pk(id: $id) { id } }`,
    { id: deviceId },
  );
  if (res.errors) throw new Error(res.errors.map((e) => e.message).join("; "));
  if (!res.data?.delete_device_by_pk) throw new Error("Устройство не найдено или недоступно");
}

export interface BindResult {
  teacher_id: number;
  teacher_name: string;
}

/** Привязка мобильного устройства по коду (эндпоинт без сессии). */
export async function bindDevice(code: string, deviceUid: string, publicKey: string): Promise<BindResult> {
  if (!/^\d{6}$/.test(code)) throw new Error("Код должен состоять из 6 цифр");
  if (!deviceUid || !publicKey) throw new Error("device_uid и public_key обязательны");

  const inv = await gqlAdmin<{ items: { id: number; teacher_id: number; expires_at: string; teacher: { name: string } }[] }>(
    `query I($h: String!) {
  items: device_invitation(
    where: { code_hash: { _eq: $h }, used_at: { _is_null: true }, expires_at: { _gt: "now()" } },
    limit: 1
  ) { id teacher_id expires_at teacher { name } }
}`,
    { h: sha256Hex(code) },
  );
  if (inv.errors) throw new Error(inv.errors.map((e) => e.message).join("; "));
  const invitation = inv.data?.items[0];
  if (!invitation) throw new Error("Код недействителен или истёк");

  const dup = await gqlAdmin<{ row: { id: number }[] }>(
    `query D($uid: String!) { row: device(where: { device_uid: { _eq: $uid } }, limit: 1) { id } }`,
    { uid: deviceUid },
  );
  if (dup.errors) throw new Error(dup.errors.map((e) => e.message).join("; "));
  if (dup.data?.row.length) throw new Error("Устройство уже привязано");

  if (await teacherDeviceExists(invitation.teacher_id)) {
    throw new Error(DEVICE_BUSY);
  }

  const ins = await gqlAdmin(
    `mutation I($id: Int!, $uid: String!, $k: String!) {
  insert_device(objects: [{ id: $id, device_uid: $uid, open_key: $k }]) { returning { id } }
}`,
    { id: invitation.teacher_id, uid: deviceUid, k: publicKey },
  );
  // device.id = teacher.id — по схеме устройство на преподавателя одно.
  // Проверяем занятость ДО вставки: Constellation отдаёт нарушение
  // первичного ключа без внятного текста («internal server error»), и по
  // тексту ошибки отличить его от сбоя нельзя.
  if (ins.errors) {
    if (await teacherDeviceExists(invitation.teacher_id)) throw new Error(DEVICE_BUSY);
    throw new Error(ins.errors.map((e) => e.message).join("; "));
  }

  await gqlAdmin(
    `mutation M($id: Int!) { update_device_invitation_by_pk(pk_columns: { id: $id }, _set: { used_at: "now()" }) { id } }`,
    { id: invitation.id },
  );

  return { teacher_id: invitation.teacher_id, teacher_name: invitation.teacher.name };
}

export interface DeviceIdentity {
  teacher_id: number;
  device_uid: string;
}

/** Проверка подписи запроса мобильного устройства (P0 п.12).
 *  Подпись ставится над «uid:timestamp:nonce»: окно метки времени 5 минут,
 *  nonce — случайная строка, сервер хранит sha256-хеш каждого использованного
 *  nonce и отклоняет повторы (TTL хеша — 10 минут, двухкратный к окну). */
export async function verifyDeviceSignature(
  deviceUid: string | null,
  timestamp: string | null,
  signature: string | null,
  nonce: string | null,
): Promise<DeviceIdentity | null> {
  if (!deviceUid || !timestamp || !signature || !nonce) return null;
  if (!/^[0-9a-f]{16,}$/i.test(nonce)) {
    throw new Error("Nonce подписи отсутствует или имеет неверный формат");
  }
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > SIGNATURE_WINDOW_SEC) {
    throw new Error("Метка времени подписи вне допустимого окна");
  }
  const res = await gqlAdmin<{ row: { id: number; open_key: string }[] }>(
    `query D($uid: String!) {
  row: device(where: { device_uid: { _eq: $uid } }, limit: 1) { id open_key }
}`,
    { uid: deviceUid },
  );
  if (res.errors) throw new Error(res.errors.map((e) => e.message).join("; "));
  const device = res.data?.row[0];
  if (!device) return null;

  const message = new TextEncoder().encode(`${deviceUid}:${timestamp}:${nonce}`);
  const ok = ed25519.verify(hexToBytes(signature), message, hexToBytes(device.open_key));
  if (!ok) throw new Error("Подпись недействительна");

  await consumeNonce(nonce);
  return { teacher_id: device.id, device_uid: deviceUid };
}

/**
 * Запоминает использованный nonce: повтор того же значения внутри окна —
 * отказ. Хранится только sha256-хеш. Устаревшие строки чистятся попутно.
 * Гонка двух одновременных запросов с одинаковым nonce выявляется не по
 * тексту ошибки (Constellation маскирует UNIQUE под «internal server
 * error»), а повторной выборкой по хешу: строка появилась — это повтор.
 */
async function consumeNonce(nonce: string): Promise<void> {
  const hash = sha256Hex(nonce);
  const dup = await gqlAdmin<{ row: { id: number }[] }>(
    `query N($h: String!) { row: device_nonce(where: { nonce_hash: { _eq: $h } }, limit: 1) { id } }`,
    { h: hash },
  );
  if (dup.errors) throw new Error(dup.errors.map((e) => e.message).join("; "));
  if (dup.data?.row.length) {
    throw new Error("Запрос повторяется: nonce уже использован");
  }

  const ins = await gqlAdmin(
    `mutation N($h: String!, $e: timestamptz!) {
  insert_device_nonce(objects: [{ nonce_hash: $h, expires_at: $e }]) { affected_rows }
}`,
    { h: hash, e: new Date(Date.now() + NONCE_TTL_SEC * 1000).toISOString() },
  );
  if (ins.errors) {
    const replay = await gqlAdmin<{ row: { id: number }[] }>(
      `query N($h: String!) { row: device_nonce(where: { nonce_hash: { _eq: $h } }, limit: 1) { id } }`,
      { h: hash },
    );
    if (replay.errors) throw new Error(replay.errors.map((e) => e.message).join("; "));
    if (replay.data?.row.length) {
      throw new Error("Запрос повторяется: nonce уже использован");
    }
    throw new Error(ins.errors.map((e) => e.message).join("; "));
  }

  await gqlAdmin(
    `mutation Cleanup { delete_device_nonce(where: { expires_at: { _lt: "now()" } }) { affected_rows } }`,
  );
}

function hexToBytes(hex: string): Uint8Array {
  if (!/^[0-9a-f]*$/i.test(hex) || hex.length % 2 !== 0) throw new Error("Ожидается hex-строка");
  return Uint8Array.from(hex.match(/../g)!.map((b) => parseInt(b, 16)));
}
