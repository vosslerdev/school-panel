import "server-only";

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { s3Delete, s3Get, s3Put, s3Enabled } from "@/lib/s3";

// Аватары хранятся объектом в S3-совместимом хранилище (RustFS, сервис
// rustfs в docker-compose), а не data URL в HTML: страница «Все пользователи»
// на 80+ профилях иной раз весила сотни килобайт только за картинки.
// Ключ объекта — avatars/<id>-<version>.<ext>; в колонке avatar лежит ссылка
// "/api/avatar/<id>?v=N", её отдаёт маршрут /api/avatar/[id] (сессия обязательна,
// ответ иммутабельный и кэшируется браузером). Версия в имени инвалидирует кэш.
//
// Если S3 не настроен (S3_ENDPOINT и компания пусты) — файлы пишутся на диск
// в AVATAR_DIR: так работают тесты и запуск без стека. Формат ссылки тот же.

export const MAX_AVATAR_BYTES = 200_000;

const AVATAR_PATH = /^\/api\/avatar\/(\d+)(\?v=\d+)?$/;
const DISK_EXT = "img";

export function avatarFileName(id: number, version: number): string {
  return `avatars/${id}-${version}.${DISK_EXT}`;
}

/** Путь, который хранится в колонке avatar. */
export function avatarUrl(id: number, version: number): string {
  return `/api/avatar/${id}?v=${version}`;
}

/** Распознаёт ссылку на объект; null — это старая data URL или пусто. */
export function parseAvatarRef(value: string | null | undefined): { id: number; version: number } | null {
  if (!value) return null;
  const m = AVATAR_PATH.exec(value);
  if (!m) return null;
  return { id: Number(m[1]), version: Number(m[2]?.slice(3) ?? 1) };
}

/** data URL, пришедшая с клиента: возвращает байты и mime-тип. */
export function decodeDataUrl(dataUrl: string): { bytes: Buffer; mime: string } | null {
  const m = /^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/.exec(dataUrl);
  if (!m) return null;
  const bytes = Buffer.from(m[3], "base64");
  if (bytes.length === 0) return null;
  return { bytes, mime: m[1] === "image/jpg" ? "image/jpeg" : m[1] };
}

function avatarDir(): string {
  return process.env.AVATAR_DIR ?? join(process.cwd(), "data", "avatars");
}

function keyOf(id: number, version: number): string {
  return avatarFileName(id, version);
}

/** Сохраняет новый аватар и возвращает ссылку для колонки. Удаляет прежний. */
export async function saveAvatarFile(userId: number, dataUrl: string, previous: string | null): Promise<string> {
  const decoded = decodeDataUrl(dataUrl);
  if (!decoded) throw new Error("Аватар должен быть изображением");
  if (decoded.bytes.length > MAX_AVATAR_BYTES) {
    throw new Error("Аватар слишком большой — выберите файл поменьше");
  }
  const prev = parseAvatarRef(previous);
  const version = prev && prev.id === userId ? prev.version + 1 : 1;

  if (s3Enabled()) {
    await s3Put(keyOf(userId, version), decoded.bytes, decoded.mime);
  } else {
    const dir = avatarDir();
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `${userId}-${version}.${DISK_EXT}`), decoded.bytes);
  }

  // Прежний объект больше не нужен: версия сменилась.
  if (prev && prev.version !== version) await removeAvatarFile(userId, previous);
  return avatarUrl(userId, version);
}

/** Удаляет объект аватара (профиль очищен). Ошибки не важны для ответа. */
export async function removeAvatarFile(userId: number, ref: string | null | undefined): Promise<void> {
  const parsed = parseAvatarRef(ref);
  if (!parsed || parsed.id !== userId) return;
  try {
    if (s3Enabled()) await s3Delete(keyOf(parsed.id, parsed.version));
    else await rm(join(avatarDir(), `${parsed.id}-${parsed.version}.${DISK_EXT}`), { force: true });
  } catch (e) {
    console.error("avatar: не удалось удалить прежний файл —", e);
  }
}

/** Читает аватар для маршрута: из S3, а без настроенного S3 — с диска. */
export async function readAvatarFile(
  id: number,
  version: number,
): Promise<{ bytes: Buffer; mime: string } | null> {
  if (!Number.isInteger(id) || !Number.isInteger(version) || id < 1 || version < 1) return null;
  if (s3Enabled()) {
    try {
      return await s3Get(keyOf(id, version));
    } catch {
      return null;
    }
  }
  try {
    const bytes = await readFile(join(avatarDir(), `${id}-${version}.${DISK_EXT}`));
    if (bytes.length === 0) return null;
    return { bytes, mime: mimeFromBytes(bytes) };
  } catch {
    return null;
  }
}

function mimeFromBytes(bytes: Buffer): string {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  return "application/octet-stream";
}
