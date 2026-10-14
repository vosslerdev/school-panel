import "server-only";

// Ограничение попыток входа: окно и лимит на пару email+IP в памяти процесса.
// Защита от перебора; при нескольких инстансах BFF счётчики не общие.

interface Attempt {
  count: number;
  firstAt: number;
}

const attempts = new Map<string, Attempt>();

/** Чистит протухшие записи и сообщает, превышен ли лимит для ключа. */
export function maxAttempts(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  for (const [k, v] of attempts) {
    if (now - v.firstAt > windowMs) attempts.delete(k);
  }
  const entry = attempts.get(key);
  return entry ? entry.count >= limit : false;
}

/** Записывает неудачную попытку; окно отсчитывается от первой неудачи. */
export function noteFailure(key: string, windowMs: number = 10 * 60 * 1000): void {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now - entry.firstAt > windowMs) {
    attempts.set(key, { count: 1, firstAt: now });
  } else {
    entry.count += 1;
  }
}

export function resetAttempts(key: string): void {
  attempts.delete(key);
}

/** IP клиента: за обратным прокси — первый адрес из X-Forwarded-For. */
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}