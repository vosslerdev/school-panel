import { Skeleton } from "@/components/ui/skeleton";

// Пока layout панели поднимает сессию, показываем оболочку,
// чтобы страница не выглядела пустой.
export default function PanelLoading() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="h-14 border-b border-border bg-background/80" />
      <div className="mx-auto w-full max-w-[1200px] flex-1 p-5 lg:p-8">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-7 w-52" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-32 rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
