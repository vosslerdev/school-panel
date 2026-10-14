import { API_URL } from "./config";
import { randomNonceHex, signHex } from "./crypto";
import { loadIdentity } from "./keys";

/** Подписанный запрос к BFF: заголовки X-Device-* проверяет сервер. */
export async function devicePost<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const identity = await loadIdentity();
  if (!identity) throw new Error("Устройство не привязано");
  const timestamp = String(Math.floor(Date.now() / 1000));
  // Подпись покрывает nonce (P0 п.12): сервер запоминает каждый использованный
  // nonce и отклоняет повторы — проиграть запрос в окне метки времени нельзя.
  const nonce = randomNonceHex();
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Device-Uid": identity.uid,
      "X-Timestamp": timestamp,
      "X-Nonce": nonce,
      "X-Signature": signHex(`${identity.uid}:${timestamp}:${nonce}`, identity.privateKey),
    },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors) throw new Error(json.errors.map((e) => e.message).join("; "));
  return json.data as T;
}

export async function bindDevice(code: string): Promise<{ teacher_name: string }> {
  const { generateKeyPair } = await import("./crypto");
  const { saveIdentity } = await import("./keys");
  const uid = generateDeviceUid();
  const { privateKeyHex, publicKeyHex } = generateKeyPair();
  const res = await fetch(`${API_URL}/api/devices`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "bind",
      code,
      device_uid: uid,
      public_key: publicKeyHex,
    }),
  });
  const json = (await res.json()) as {
    data?: { teacher_name: string; teacher_id: number };
    errors?: { message: string }[];
  };
  if (json.errors) throw new Error(json.errors.map((e) => e.message).join("; "));
  await saveIdentity(uid, privateKeyHex);
  return { teacher_name: json.data!.teacher_name };
}

function generateDeviceUid(): string {
  // DEVICE_UID = hash(UUID + код) — по схеме из ТЗ (P0 п.11);
  // код подмешивается на сервере через приглашение, здесь — случайная основа.
  const rnd = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  return bytesToHexStr(rnd);
}

function bytesToHexStr(bytes: number[]): string {
  return bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
}
