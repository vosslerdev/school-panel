import { Cookie as CookieIcon } from "lucide-react";
import { redirect } from "next/navigation";

import { LoginBrand } from "@/components/LoginBrand";
import { LoginForm } from "@/components/LoginForm";
import { getSession } from "@/lib/session";
import { ssoConfigured } from "@/lib/sso";
import { APP_VERSION } from "@/lib/version";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getSession()) redirect("/");

  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="relative flex flex-col bg-white px-6 py-8 sm:px-10">
        <div
          className="pointer-events-none absolute -top-32 -left-28 size-80 rounded-full bg-[#1f7ed4]/[0.06] blur-3xl"
          aria-hidden
        />
        <div className="flex flex-1 flex-col items-center justify-center gap-2">
          <div className="relative w-full max-w-[22rem]">
            <LoginForm />
          </div>
          {ssoConfigured() && (
            <a
              href="/api/auth/sso"
              className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Войти через корпоративный аккаунт (Zitadel)
            </a>
          )}
        </div>

        <div className="relative flex flex-col items-center gap-1 text-center text-[11px] text-muted-foreground/70">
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