// Формат и правила ключа входа преподавателя (AGENTS.md п.13).
// Модуль без server-only: используется и сервером (web/lib/access-keys.ts),
// и клиентским компонентом админской страницы.

// NM-XXXX-XXXX-XXXX-XXXX, алфавит Crockford base32 (без похожих символов 0/O, 1/I/L).
// 16 символов по 5 бит — около 80 бит энтропии.
export const ACCESS_KEY_TTL_DAYS = 30;

const KEY_GROUPS = 4;
const KEY_GROUP_LEN = 4;
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const KEY_PATTERN = new RegExp(`^NM-(?:[${ALPHABET}]{${KEY_GROUP_LEN}}-){${KEY_GROUPS - 1}}[${ALPHABET}]{${KEY_GROUP_LEN}}$`);

export function normalizeKey(input: string): string {
  return input.trim().toUpperCase();
}

export function isValidKeyFormat(key: string): boolean {
  return KEY_PATTERN.test(key);
}

/** Первая группа без префикса NM- — по ней ищем кандидатов, полный ключ сверяем по хешу. */
export function keyPrefixOf(key: string): string {
  return key.slice(3, 3 + KEY_GROUP_LEN);
}

/** Алфавит для генерации: 32 символа без визуально неоднозначных. */
export function keyAlphabet(): string {
  return ALPHABET;
}

export function keyGroupLength(): number {
  return KEY_GROUP_LEN;
}

export function keyGroupCount(): number {
  return KEY_GROUPS;
}