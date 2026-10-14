// Корпоративная почта организации.
//
// ВГУ — компания, обслуживающая систему учёта посещаемости. `@vsu.by` —
// основной домен учётных записей (администратора, преподавателей и студентов):
// он подставляется автоматически, когда пользователь вводит только имя
// ящика, и показывается подсказкой на форме входа.
//
// Модуль импортируется и сервером, и клиентскими компонентами, поэтому
// здесь нет `server-only` и нет process.env: клиентский бандл не увидит
// серверные переменные. Домен задан константой как единственный источник
// правды — иначе клиентская и серверная проверки разошлись бы.

export const COMPANY_NAME = "ВГУ";
export const COMPANY_EMAIL_DOMAIN = "vsu.by";
export const COMPANY_EMAIL_SUFFIX = `@${COMPANY_EMAIL_DOMAIN}`;

// Практический предел: локальная часть до 64 символов, домен — буквы/цифры/дефис.
const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

/** Нормализация адреса перед сравнением и сохранением: обрезка и нижний регистр. */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Дополняет введённое имя ящика корпоративным доменом.
 * Уже указанный домен (в т.ч. сторонний) не переписывается: администратор
 * может завести внешнюю учётную запись осознанно.
 */
export function withCompanyDomain(raw: string): string {
  const value = normalizeEmail(raw);
  if (!value) return "";
  if (value.includes("@")) return value;
  return `${value}${COMPANY_EMAIL_SUFFIX}`;
}

/** Часть адреса до «@»: для приветствия и подписи в интерфейсе. */
export function emailLocalPart(email: string): string {
  const at = email.indexOf("@");
  return at === -1 ? email : email.slice(0, at);
}

export function isValidEmail(email: string): boolean {
  const value = normalizeEmail(email);
  return value.length <= 254 && EMAIL_RE.test(value);
}

/** Адрес в основном домене компании — для подсветки и подсказок в UI. */
export function isCompanyEmail(email: string): boolean {
  return normalizeEmail(email).endsWith(COMPANY_EMAIL_SUFFIX);
}