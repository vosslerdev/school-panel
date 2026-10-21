import { AccessKeysManager } from "@/components/AccessKeysManager";

export const dynamic = "force-dynamic";

// Вход преподавателя без пароля — по ключу входа (AGENTS.md п.13). Раньше здесь
// были ещё и одноразовые коды первого входа; удалены (решение владельца
// 2026-10-19), первый вход теперь тоже по ключу.

export default function Page() {
  return (
    <section className="grid gap-8">
      <div>
        <h1 className="text-xl font-semibold">Ключи входа</h1>
        <p className="text-sm text-muted-foreground">
          Преподаватель входит по ключу вместо пароля. Ключ показывается один раз и действует
          30 дней; ключ нового преподавателя выдаётся автоматически при создании учётной записи.
        </p>
      </div>
      <AccessKeysManager />
    </section>
  );
}
