import "./globals.css";
import { JetBrains_Mono, Onest } from "next/font/google";

import { LazyCursorRobot } from "@/components/LazyCursorRobot";
import { SoundEffects } from "@/components/ui/sound";
import { SoundToasts } from "@/components/SoundToasts";
import { Toasts } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

// Onest — свободный гротеск с полной кириллицей, ближайший аналог
// General Sans / Suisse Intl (сами они латиница-only). Variable 100–900.
const onest = Onest({
  subsets: ["latin", "cyrillic"],
  variable: "--font-sans",
});

// Моношрифт для идентификаторов вне канвы дашбордов (ключи доступа, пароли).
// Обязателен subset "cyrillic" (lang="ru"): моноширинный шрифт без кириллицы
// роняет русские подписи в системный шрифт. Канва `.dash` алиасит его в санс.
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-mono",
});

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // TooltipProvider обязателен для сайдбара и подсказок shadcn/ui: без него
    // компонент Tooltip падает на этапе рендера («must be used within
    // TooltipProvider») и тянет за собой весь layout панели.
    <TooltipProvider delayDuration={200}>
      <html lang="ru" className={cn("font-sans", onest.variable, jetbrainsMono.variable)} suppressHydrationWarning>
        {/* SoundEffects — слой звуков интерфейса (@kobra/sound): один слушатель на
            документ, читает data-slot/data-sound на нажатом элементе. Браузер
            держит звук до первого клика, поэтому самый первый отклик не слышен —
            это ожидаемое поведение, а не ошибка. */}
        <body className="font-sans text-foreground antialiased tracking-tight">
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
          <SoundEffects>
            {children}
            {/* Уведомления — на всех страницах, включая вход и постановку
                пароля; звук к ним добавляет SoundToasts. */}
            <Toasts position="top-center" />
            <SoundToasts />
            <LazyCursorRobot />
          </SoundEffects>
        </ThemeProvider>
        </body>
      </html>
    </TooltipProvider>
  );
}
