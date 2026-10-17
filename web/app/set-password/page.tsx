import { Cookie as CookieIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { LoginBrand } from "@/components/LoginBrand";
import { SetPasswordForm } from "@/components/SetPasswordForm";
import { getSession } from "@/lib/session";
import { APP_VERSION } from "@/lib/version";

export const dynamic = "force-dynamic";

// Второй шаг входа по коду: сессии ещё нет, поэтому страница доступна всем,
// но отработает только с cookie nm_code_auth (15 минут) — без неё форма
// вернёт 401 и клиент уведомит о том, что код уже недействителен.

export default async function SetPasswordPage() {
  if (await getSession()) redirect("/");

  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="relative flex flex-col bg-white px-6 py-8 sm:px-10">
        <div className="flex flex-1 flex-col items-center justify-center gap-3">
          <div className="w-full max-w-[22rem]">
            <SetPasswordForm />
          </div>
          <Link
            href="/login"
            className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Вернуться ко входу
          </Link>
        </div>

        <div className="flex flex-col items-center gap-1 text-center text-[11px] text-muted-foreground/70">
          <p className="flex items-center gap-1.5">
            <CookieIcon className="size-3.5" aria-hidden />
            Мы используем технические cookie для работы сайта
          </p>
          <p className="text-muted-foreground/50">{APP_VERSION}</p>
        </div>
      </section>

      <LoginBrand />
    </main>
  );
}