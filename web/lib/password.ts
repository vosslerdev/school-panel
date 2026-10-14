import "server-only";

import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";

// Хеширование паролей: scrypt из node:crypto (NIST SP 800-132, memory-hard).
// Формат хранения: scrypt$N$r$p$<salt-base64url>$<hash-base64url>.
// Параметры по умолчанию соответствуют OWASP (N=2^15, r=8, p=3 — 32 МБ на хеш).
//
// Legacy: до появления авторизации пароли хешировались sha256 без соли.
// Такой хеш проверяется, а при успешном входе молча переводится на scrypt.

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 3;
const KEY_LEN = 32;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password.normalize("NFKC"), salt, KEY_LEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: 128 * SCRYPT_N * SCRYPT_R * 2,
  });
  return ["scrypt", SCRYPT_N, SCRYPT_R, SCRYPT_P, salt.toString("base64url"), hash.toString("base64url")].join("$");
}

/** Возвращает true, если хеш устарел и пароль следует перезаписать на scrypt. */
export function needsRehash(stored: string): boolean {
  return !stored.startsWith("scrypt$");
}

export function verifyPassword(password: string, stored: string): boolean {
  const legacy = sha256(password);
  if (legacy === stored) return true;

  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const [, nRaw, rRaw, pRaw, saltRaw, hashRaw] = parts;
  const N = Number(nRaw);
  const r = Number(rRaw);
  const p = Number(pRaw);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return false;

  const salt = Buffer.from(saltRaw, "base64url");
  const actual = Buffer.from(hashRaw, "base64url");

  let expected: Buffer;
  try {
    expected = scryptSync(password.normalize("NFKC"), salt, actual.length, {
      N,
      r,
      p,
      maxmem: 128 * N * r * 2,
    });
  } catch {
    return false;
  }

  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function sha256(password: string): string {
  return createHash("sha256").update(password).digest("hex");
}

/** Пароль для выдачи преподавателю: читаемый, но случайный (не словарный). */
export function generatePassword(): string {
  const words = ["karta", "les", "rod", "sad", "dom", "miech", "list", "verba", "olen", "sova", "kuhnia", "stol"];
  const pick = <T,>(arr: T[]): T => arr[randomInt(arr.length)];
  return `${pick(words)}-${pick(words)}-${randomInt(100, 999).toString().padStart(3, "0")}`;
}

/**
 * Временный пароль для сброса («забыли пароль»): к словесной схеме добавлены
 * заглавная буква, четырёхзначное число и спецсимвол — требования к сложности
 * выполняются, читать и диктовать по телефону остаётся удобно.
 */
export function generateTemporaryPassword(): string {
  const words = ["Karta", "Les", "Rod", "Sad", "Dom", "Miech", "List", "Verba", "Olen", "Sova", "Kuhnia", "Stol"];
  const symbols = "!@#$%*&";
  const pick = <T,>(arr: T[]): T => arr[randomInt(arr.length)];
  return `${pick(words)}-${pick(words).toLowerCase()}-${randomInt(1000, 9999)}${symbols[randomInt(symbols.length)]}`;
}
