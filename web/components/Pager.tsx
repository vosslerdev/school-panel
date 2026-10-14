import Link from "next/link";

import { Button } from "@/components/ui/button";

/** Постраничная навигация: ссылки с сохранением текущих фильтров (query). */
export function Pager({
  page,
  pages,
  query,
  basePath,
}: {
  page: number;
  pages: number;
  query: Record<string, string>;
  basePath: string;
}) {
  if (pages <= 1) return null;

  const href = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value && !(key === "page" && target === 1)) params.set(key, value);
    }
    if (target > 1) params.set("page", String(target));
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const numbers: number[] = [];
  for (let n = Math.max(1, page - 2); n <= Math.min(pages, page + 2); n++) numbers.push(n);

  return (
    <nav className="flex flex-wrap items-center justify-center gap-1.5">
      {/* disabled у ссылки не работает (это <a>), поэтому на краях рендерим
          обычную неактивную кнопку, а в середине — ссылку */}
      {page <= 1 ? (
        <Button type="button" variant="outline" size="sm" disabled>
          Назад
        </Button>
      ) : (
        <Button asChild variant="outline" size="sm">
          <Link href={href(page - 1)}>Назад</Link>
        </Button>
      )}
      {numbers[0] > 1 && <span className="px-1 text-sm text-muted-foreground">…</span>}
      {numbers.map((n) => (
        <Button key={n} asChild variant={n === page ? "default" : "outline"} size="sm">
          <Link href={href(n)} aria-current={n === page ? "page" : undefined}>
            {n}
          </Link>
        </Button>
      ))}
      {numbers[numbers.length - 1] < pages && <span className="px-1 text-sm text-muted-foreground">…</span>}
      {page >= pages ? (
        <Button type="button" variant="outline" size="sm" disabled>
          Вперёд
        </Button>
      ) : (
        <Button asChild variant="outline" size="sm">
          <Link href={href(page + 1)}>Вперёд</Link>
        </Button>
      )}
    </nav>
  );
}