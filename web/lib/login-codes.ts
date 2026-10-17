import "server-only";

import { createHash, randomInt } from "node:crypto";

import { gql, gqlAdmin } from "@/lib/graphql";
import { LOGIN_CODE_LENGTH, LOGIN_CODE_TTL_HOURS } from "@/lib/login-code-format";

// Одноразовый код входа вместо временного пароля (решение владельца
// 2026-10-15): администратор выдаёт преподавателю шесть цифр, преподаватель
// входит по коду один раз и тут же задаёт себе пароль (см. app/auth/set-password).
//
// В БД лежит только sha256-хеш кода и две последние цифры для подсказки в
// админском списке. Перебор защищён лимитом попыток по IP в маршруте
// /api/auth/login-code (пять попыток на 15 минут), поэтому медленный KDF
// не нужен: шестизначное пространство слишком мало, чтобы полагаться на хеш.

export interface LoginCodeRow {
  id: number;
  teacher_id: number;
  code_tail: string;
  created_at: string;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
  teacher: { name: string } | null;
}

export interface IssuedCode {
  /** сам код — возвращается только здесь, в БД его нет */
  code: string;
  expires_at: string;
  teacher_id: number;
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function generateCode(): string {
  return String(randomInt(0, 10 ** LOGIN_CODE_LENGTH)).padStart(LOGIN_CODE_LENGTH, "0");
}

/** Приводит ввод к шести цифрам: пробелы, дефисы и буквы отбрасываются. */
export function normalizeCode(raw: string): string {
  return raw.replace(/\D+/g, "").slice(0, LOGIN_CODE_LENGTH);
}

// ---------- операции администратора (роль ADMIN через permissions) ----------

const LIST_CODES = `
query Codes {
  items: login_code(order_by: { created_at: desc }, limit: 100) {
    id teacher_id code_tail created_at expires_at used_at revoked_at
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
  items: login_code(
    where: { teacher_id: { _eq: $teacherId }, used_at: { _is_null: true }, revoked_at: { _is_null: true } }
  ) {
    id
  }
}`;

const ACTIVE_BY_HASH = `
query ByHash($hash: String!) {
  items: login_code(where: { code_hash: { _eq: $hash }, used_at: { _is_null: true }, revoked_at: { _is_null: true } }, limit: 2) {
    id
  }
}`;

const REVOKE_BY_ID = `
mutation Revoke($id: Int!) {
  update_login_code(where: { id: { _eq: $id } }, _set: { revoked_at: "now()" }) {
    returning { id }
  }
}`;

const INSERT_CODE = `
mutation InsertCode($teacherId: Int!, $hash: String!, $tail: String!, $expiresAt: timestamptz!, $createdBy: Int) {
  insert_login_code(
    objects: [{ teacher_id: $teacherId, code_hash: $hash, code_tail: $tail, expires_at: $expiresAt, created_by: $createdBy }]
  ) {
    returning { id expires_at }
  }
}`;

/**
 * Выдаёт код преподавателю. Прежние неиспользованные коды этого преподавателя
 * отзываются: одновременно действует только один (как с ключом входа).
 */
export async function issueLoginCode(teacherId: number, createdBy: number | null): Promise<IssuedCode> {
  const check = await gql<{ items: { id: number; name: string; user: { id: number; role: string } | null }[] }>(
    CHECK_TEACHER,
    { id: teacherId },
  );
  const teacher = check.data?.items[0];
  if (check.errors) {
    throw new Error(`не удалось проверить преподавателя: ${check.errors.map((e) => e.message).join("; ")}`);
  }
  if (!teacher) throw new Error("Преподаватель не найден");
  if (teacher.user?.role !== "TEACHER") {
    throw new Error("Код входа выдаётся только преподавателю");
  }

  const current = await gql<{ items: { id: number }[] }>(ACTIVE_FOR_TEACHER, { teacherId });
  for (const row of current.data?.items ?? []) {
    await gql(REVOKE_BY_ID, { id: row.id });
  }

  const expiresAt = new Date(Date.now() + LOGIN_CODE_TTL_HOURS * 60 * 60 * 1000).toISOString();

  // Шесть цифр — 10^6 вариантов; коллизия с уже действующим кодом маловероятна,
  // но проверяем и пробуем ещё раз, иначе вход сработал бы не с тем кодом.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateCode();
    const hash = sha256Hex(code);
    const taken = await gql<{ items: { id: number }[] }>(ACTIVE_BY_HASH, { hash });
    if ((taken.data?.items.length ?? 0) > 0) continue;

    const res = await gql<{ insert_login_code: { returning: { id: number; expires_at: string }[] } }>(
      INSERT_CODE,
      { teacherId, hash, tail: code.slice(-2), expiresAt, createdBy },
    );
    const created = res.data?.insert_login_code.returning[0];
    if (res.errors || !created) {
      throw new Error(`не удалось выдать код: ${res.errors?.map((e) => e.message).join("; ") ?? "нет данных"}`);
    }
    return { code, expires_at: created.expires_at, teacher_id: teacherId };
  }

  throw new Error("не удалось выдать код: слишком много совпадений, попробуйте ещё раз");
}

export async function listLoginCodes(): Promise<LoginCodeRow[]> {
  const res = await gql<{ items: LoginCodeRow[] }>(LIST_CODES);
  if (res.errors) throw new Error(res.errors.map((e) => e.message).join("; "));
  return res.data?.items ?? [];
}

export async function revokeLoginCode(id: number): Promise<void> {
  const res = await gql(REVOKE_BY_ID, { id });
  if (res.errors) throw new Error(res.errors.map((e) => e.message).join("; "));
}

// ---------- проверка кода при входе ----------

const FIND_ACTIVE = `
query Active($hash: String!) {
  items: login_code(where: { code_hash: { _eq: $hash }, used_at: { _is_null: true }, revoked_at: { _is_null: true } }, limit: 2) {
    id teacher_id expires_at
  }
}`;

const MARK_USED = `
mutation MarkUsed($id: Int!) {
  update_login_code(where: { id: { _eq: $id } }, _set: { used_at: "now()" }) {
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

export type CodeLoginResult =
  | { ok: true; user: { id: number; email: string; name: string | null } }
  | { ok: false; reason: string };

/**
 * Проверяет код и «сжигает» его: код одноразовый, после входа сразу
 * выдаётся короткая сессия на постановку пароля (cookie nm_code_auth).
 * Проверка идёт от admin secret — пользовательского JWT ещё нет.
 */
export async function loginWithCode(rawCode: string): Promise<CodeLoginResult> {
  const code = normalizeCode(rawCode);
  if (code.length !== LOGIN_CODE_LENGTH) {
    return { ok: false, reason: "Введите шестизначный код" };
  }

  const found = await gqlAdmin<{ items: { id: number; teacher_id: number; expires_at: string }[] }>(FIND_ACTIVE, {
    hash: sha256Hex(code),
  });
  if (found.errors) {
    return { ok: false, reason: "Сервис временно недоступен, попробуйте позже" };
  }

  const rows = found.data?.items ?? [];
  if (rows.length === 0) return { ok: false, reason: "Код недействителен" };
  if (rows.length > 1) return { ok: false, reason: "Код недействителен" };
  const row = rows[0];

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return { ok: false, reason: "Срок действия кода истёк — обратитесь к администратору" };
  }

  const teacherRes = await gqlAdmin<{
    items: { id: number; name: string; user: { id: number; email: string; role: string } | null }[];
  }>(LOAD_TEACHER, { id: row.teacher_id });
  const teacher = teacherRes.data?.items[0];
  const user = teacher?.user;
  if (!teacher || !user || user.role !== "TEACHER") {
    return { ok: false, reason: "Код не даёт доступа к этой учётной записи" };
  }

  const used = await gqlAdmin(MARK_USED, { id: row.id });
  if (used.errors) {
    return { ok: false, reason: "Сервис временно недоступен, попробуйте позже" };
  }

  return { ok: true, user: { id: user.id, email: user.email, name: teacher.name } };
}

/** Код не должен открывать доступ к разделу без пароля: снимаем его сразу. */
export async function burnRemainingCodes(teacherId: number): Promise<void> {
  const current = await gqlAdmin<{ items: { id: number }[] }>(ACTIVE_FOR_TEACHER, { teacherId });
  for (const r of current.data?.items ?? []) {
    await gqlAdmin(REVOKE_BY_ID, { id: r.id });
  }
}