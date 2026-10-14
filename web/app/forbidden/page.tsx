import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-muted/40 p-6">
      <div className="grid justify-items-center gap-3 text-center">
        <h1 className="text-lg font-semibold">Недостаточно прав</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Раздел доступен другой роли. Если это ошибка — обратитесь к администратору системы.
        </p>
        <Link href="/" className="text-sm font-medium text-foreground underline underline-offset-4">
          На главную
        </Link>
      </div>
    </main>
  );
}
