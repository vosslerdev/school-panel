import {
  isValidEmail,
  normalizeEmail,
} from "@/lib/company";

// Серверная валидация форм. Клиентские проверки в EntityBrowser — это удобство,
// а не граница: прямой POST в /api/entities/[entity] их обходит, поэтому те же
// правила повторяются здесь (BFF остаётся единственной точкой входа для браузера).

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 200;

export function validateEmail(raw: string): string | null {
  const email = normalizeEmail(raw);
  if (!email) return "Укажите email";
  if (!isValidEmail(email)) return "Некорректный email";
  return null;
}

/**
 * Приводит адрес к виду с доменом компании и проверяет его.
 * Возвращает нормализованный адрес либо текст ошибки.
 */
// Домен не дописывается: пользователь вводит адрес целиком.
export function prepareEmail(raw: string): { email: string } | { error: string } {
  const email = normalizeEmail(raw);
  const error = validateEmail(email);
  return error ? { error } : { email };
}

export function validatePassword(raw: string, required: boolean): string | null {
  if (!raw) return required ? "Укажите пароль" : null;
  if (raw.length < MIN_PASSWORD_LENGTH) {
    return `Пароль короче ${MIN_PASSWORD_LENGTH} символов`;
  }
  if (raw.length > MAX_PASSWORD_LENGTH) return "Пароль слишком длинный";
  return null;
}

/**
 * Проверка данных формы сущности перед GraphQL-мутацией.
 * Возвращает список сообщений: пустой массив — всё в порядке.
 */
export function validateEntityData(
  cfg: { fields: { name: string; label: string; type: string; required?: boolean }[] },
  data: Record<string, unknown>,
): string[] {
  const errors: string[] = [];
  for (const f of cfg.fields) {
    // значение приходит из JSON: строка из формы, но прямой POST может
    // принести число или null — приводим к строке, чтобы не падать на .trim()
    const value = String(data[f.name] ?? "").trim();
    if (f.required && !value) errors.push(`Заполните поле «${f.label}»`);
    if (value && f.type === "number" && !Number.isFinite(Number(value))) {
      errors.push(`Поле «${f.label}» должно быть числом`);
    }
    if (value && f.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      errors.push(`Поле «${f.label}»: ожидается дата в формате ГГГГ-ММ-ДД`);
    }
    if (value && f.type === "time" && !/^\d{2}:\d{2}(:\d{2})?$/.test(value)) {
      errors.push(`Поле «${f.label}»: ожидается время в формате ЧЧ:ММ`);
    }
  }
  return errors;
}