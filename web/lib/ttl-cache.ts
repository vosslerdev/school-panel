import "server-only";

// Мини-кэш ответов в памяти процесса: для «горячих» выборок дашборда,
// которые меняются редко. Кэш живёт в пределах процесса, поэтому при нескольких
// инстансах BFF данные могут обновляться неравномерно.

interface Entry {
  value: unknown;
  expiresAt: number;
}

const store = new Map<string, Entry>();

/**
 * Возвращает значение из кэша, если оно свежее, иначе зовёт loader и кладёт
 * результат. Если loader бросит исключение, в кэш ничего не попадёт.
 */
export async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.value as T;
  }

  const value = await loader();
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

export function invalidate(key: string): void {
  store.delete(key);
}

export function invalidateAll(): void {
  store.clear();
}
