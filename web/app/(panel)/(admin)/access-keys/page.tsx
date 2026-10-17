import { AccessKeysManager } from "@/components/AccessKeysManager";
import { LoginCodesManager } from "@/components/LoginCodesManager";

export const dynamic = "force-dynamic";

// Способы входа преподавателя без пароля: одноразовый код первого входа и
// постоянный ключ входа (AGENTS.md п.13, решение владельца 2026-10-15).

export default function Page() {
  return (
    <section className="grid gap-8">
      <div>
        <h1 className="text-xl font-semibold">Коды и ключи входа</h1>
        <p className="text-sm text-muted-foreground">
          Преподаватель входит без пароля: сначала по одноразовому коду (и задаёт себе пароль),
          затем по ключу входа на 30 дней.
        </p>
      </div>
      <LoginCodesManager />
      <AccessKeysManager />
    </section>
  );
}