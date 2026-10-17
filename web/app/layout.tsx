import "./globals.css";
import { Geist } from "next/font/google";

import { SoundEffects } from "@/components/ui/sound";
import { SoundToasts } from "@/components/SoundToasts";
import { Toasts } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // TooltipProvider обязателен для сайдбара и подсказок shadcn/ui: без него
    // компонент Tooltip падает на этапе рендера («must be used within
    // TooltipProvider») и тянет за собой весь layout панели.
    <TooltipProvider delayDuration={200}>
      <html lang="ru" className={cn("font-sans", geist.variable)}>
        {/* SoundEffects — слой звуков интерфейса (@kobra/sound): один слушатель на
            документ, читает data-slot/data-sound на нажатом элементе. Браузер
            держит звук до первого клика, поэтому самый первый отклик не слышен —
            это ожидаемое поведение, а не ошибка. */}
        <body className="font-sans text-foreground antialiased">
          <SoundEffects>
            {children}
            {/* Уведомления — на всех страницах, включая вход и постановку
                пароля; звук к ним добавляет SoundToasts. */}
            <Toasts position="top-center" />
            <SoundToasts />
          </SoundEffects>
        </body>
      </html>
    </TooltipProvider>
  );
}
