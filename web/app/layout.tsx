import "./globals.css";
import { Geist } from "next/font/google";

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
        <body className="font-sans text-foreground antialiased">{children}</body>
      </html>
    </TooltipProvider>
  );
}
