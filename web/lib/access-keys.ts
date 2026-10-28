import "server-only";

import { createHash, randomInt } from "node:crypto";

import {
  ACCESS_KEY_TTL_DAYS,
  isValidKeyFormat,
  keyAlphabet,
  keyGroupCount,
  keyGroupLength,
  keyPrefixOf,
  normalizeKey,
} from "@/lib/access-key-format";
import { gql, gqlAdmin } from "@/lib/graphql";

// Ключ входа преподавателя (AGENTS.md п.13) — промежуточный способ входа вместо SSO
// с Zitadel. Администратор выдаёт ключ, ключ показывается один раз и действует 30 дней.
//
// Формат: NM-XXXX-XXXX-XXXX-XXXX, алфавит Crockford base32 (без похожих символов
// 0/O, 1/I/L). 16 символов по 5 бит — около 80 бит энтропии, поэтому перебор
// бессмысленен и для хранения достаточно sha256 (медленный KDF не нужен).

export { ACCESS_KEY_TTL_DAYS } from "@/lib/access-key-format";

export interface AccessKeyRow {
  id: number;
  teacher_id: number;
  key_prefix: string;
  issued_at: string;
  expires_at: string;
  revoked_at: string | null;
  last_used_at: string | null;
  teacher: { name: string };
}

export interface IssuedKey {
  /** сам ключ — возвращается только здесь, в БД его нет */
  key: string;
  expires_at: string;
  teacher_id: number;
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function randomGroup(): string {
  const alphabet = keyAlphabet();
  let out = "";
  for (let i = 0; i < keyGroupLength(); i++) {
    out += alphabet[randomInt(alphabet.length)];
  }
  return out;
}

function generateKey(): string {
  return `NM-${Array.from({ length: keyGroupCount() }, randomGroup).join("-")}`;
}

// ---------- операции администратора (роль ADMIN через permissions) ----------

const LIST_KEYS = `
query Keys {
  items: teacher_login_key(order_by: { issued_at: desc }) {
    id teacher_id key_prefix issued_at expires_at revoked_at last_used_at
    teacher { name }
  }
}`;

const CHECK_TEACHER = `
query CheckTeacher($id: Int!) {
  items: teacher(where: { id: { _eq: $id } }, limit: 1) {
    id name
    user { id role }
  }
}`;

const ACTIVE_FOR_TEACHER = `
query Active($teacherId: Int!) {
  items: teacher_login_key(
    where: { teacher_id: { _eq: $teacherId }, revoked_at: { _is_null: true } }
    order_by: { issued_at: desc }
  ) {
    id
  }
}`;

const REVOKE_BY_ID = `
mutation Revoke($id: Int!) {
  update_teacher_login_key(where: { id: { _eq: $id } }, _set: { revoked_at: "now()" }) {
    returning { id }
  }
}`;

const INSERT_KEY = `
mutation InsertKey($teacherId: Int!, $hash: String!, $prefix: String!, $expiresAt: timestamptz!, $createdBy: Int) {
  insert_teacher_login_key(
    objects: [{ teacher_id: $teacherId, key_hash: $hash, key_prefix: $prefix, expires_at: $expiresAt, created_by: $createdBy }]
  ) {
    returning { id expires_at }
  }
}`;

/**
 * Выдаёт ключ преподавателю. Прежние неотозванные ключи этого преподавателя
 * отзываются: одновременно действует только один (AGENTS.md п.13).
 */
export async function issueAccessKey(
  teacherId: number,
  createdBy: number | null,
): Promise<IssuedKey> {
  // Проверка до вставки: нарушение FK Constellation отдаёт как «internal server error»,
  // администратору нужен понятный ответ.
  const check = await gql<{
    items: { id: number; name: string; user: { id: number; role: string } | null }[];
  }>(CHECK_TEACHER, { id: teacherId });
  const teacher = check.data?.items[0];
  if (check.errors) {
    throw new Error(`не удалось проверить преподавателя: ${check.errors.map((e) => e.message).join("; ")}`);
  }
  if (!teacher) {
    throw new Error("Преподаватель не найден");
  }
  if (teacher.user?.role !== "TEACHER") {
    throw new Error("Ключ входа выдаётся только преподавателю");
  }

  const current = await gql<{ items: { id: number }[] }>(ACTIVE_FOR_TEACHER, { teacherId });
  for (const row of current.data?.items ?? []) {
    await gql(REVOKE_BY_ID, { id: row.id });
  }

  const key = generateKey();
  const expiresAt = new Date(Date.now() + ACCESS_KEY_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const res = await gql<{ insert_teacher_login_key: { returning: { id: number; expires_at: string }[] } }>(
    INSERT_KEY,
    {
      teacherId,
      hash: sha256Hex(key),
      prefix: keyPrefixOf(key),
      expiresAt,
      createdBy,
    },
  );

  const created = res.data?.insert_teacher_login_key.returning[0];
  if (res.errors || !created) {
    throw new Error(`не удалось выдать ключ: ${res.errors?.map((e) => e.message).join("; ") ?? "нет данных"}`);
  }

  return { key, expires_at: created.expires_at, teacher_id: teacherId };
}

export async function listAccessKeys(): Promise<AccessKeyRow[]> {
  const res = await gql<{ items: AccessKeyRow[] }>(LIST_KEYS);
  if (res.errors) {
    throw new Error(res.errors.map((e) => e.message).join("; "));
  }
  return res.data?.items ?? [];
}

export async function revokeAccessKey(id: number): Promise<void> {
  const res = await gql<{ update_teacher_login_key: { returning: { id: number }[] } }>(REVOKE_BY_ID, { id });
  if (res.errors) throw new Error(res.errors.map((e) => e.message).join("; "));
  if (!res.data?.update_teacher_login_key.returning.length) {
    throw new Error("Ключ не найден или недоступен");
  }
}

// ---------- проверка ключа при входе ----------

const FIND_BY_HASH = `
query ByHash($hash: String!) {
  items: teacher_login_key(where: { key_hash: { _eq: $hash } }, limit: 1) {
    id teacher_id key_prefix expires_at revoked_at
  }
}`;

const MARK_USED = `
mutation MarkUsed($id: Int!) {
  update_teacher_login_key(where: { id: { _eq: $id } }, _set: { last_used_at: "now()" }) {
    returning { id }
  }
}`;

const LOAD_TEACHER = `
query Teacher($id: Int!) {
  items: teacher(where: { id: { _eq: $id } }, limit: 1) {
    id name
    user { id email role }
  }
}`;

export type KeyLoginResult =
  | { ok: true; user: { id: number; email: string; name: string | null } }
  | { ok: false; reason: string };

/**
 * Проверяет ключ и возвращает преподавателя. Ключ даёт только роль TEACHER:
 * учётная запись с другой ролью отклоняется, даже если ключ существует.
 */
export async function loginWithAccessKey(rawKey: string): Promise<KeyLoginResult> {
  const key = normalizeKey(rawKey);
  if (!isValidKeyFormat(key)) {
    return { ok: false, reason: "Неверный формат ключа" };
  }

  // Ищем по хешу: префикс нужен только для индексации кандидатов при отзыве.
  const found = await gqlAdmin<{
    items: { id: number; teacher_id: number; expires_at: string; revoked_at: string | null }[];
  }>(FIND_BY_HASH, { hash: sha256Hex(key) });

  if (found.errors) {
    return { ok: false, reason: "Сервис временно недоступен, попробуйте позже" };
  }

  const row = found.data?.items[0];
  if (!row || row.revoked_at) {
    return { ok: false, reason: "Ключ недействителен" };
  }
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return { ok: false, reason: "Срок действия ключа истёк — обратитесь к администратору" };
  }

  const teacherRes = await gqlAdmin<{
    items: { id: number; name: string; user: { id: number; email: string; role: string } | null }[];
  }>(LOAD_TEACHER, { id: row.teacher_id });

  const teacher = teacherRes.data?.items[0];
  const user = teacher?.user;
  if (!teacher || !user || user.role !== "TEACHER") {
    return { ok: false, reason: "Ключ не даёт доступа к этой учётной записи" };
  }

  await gqlAdmin(MARK_USED, { id: row.id });

  return { ok: true, user: { id: user.id, email: user.email, name: teacher.name } };
}