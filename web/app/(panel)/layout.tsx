import { ThemeToggle } from "@/components/theme-toggle";
import { PanelBreadcrumb } from "@/components/PanelBreadcrumb";
import { PasswordChangeGuard } from "@/components/PasswordChangeGuard";
import { ReminderBell } from "@/components/ReminderBell";
import { SessionRenewer } from "@/components/SessionRenewer";
import { SidebarNav } from "@/components/SidebarNav";
import { TicketRealtimeBridge } from "@/components/TicketRealtimeBridge";
import { TicketSidebar } from "@/components/TicketSidebar";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { isDemoMode } from "@/lib/demo";
import { Session } from "@/lib/session";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const session: Session | null = await getSession();

  // Сессии нет: либо не вошёл, либо access-токен истёк — тогда клиент
  // продлит её по refresh-токену (SessionRenewer), а при отказе уйдёт на /login.
  if (!session) return <SessionRenewer />;

  const user = { email: session.email, role: session.role, name: session.name, avatar: session.avatar ?? null };

  return (
    <SidebarProvider>
      <SidebarNav role={session.role} user={user} />
      <SidebarInset className="min-w-0">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1 md:hidden" />
          <Separator
            orientation="vertical"
            className="mr-2 data-vertical:h-4 data-vertical:self-auto md:hidden"
          />
          <PanelBreadcrumb />
          <div className="ml-auto flex items-center gap-2">
            {isDemoMode() && (
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                Демо · без сохранения
              </span>
            )}
            <ReminderBell role={session.role} />
            <ThemeToggle />
          </div>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">{children}</div>
      </SidebarInset>
      <TicketSidebar role={session.role} />
      {/* Realtime тикетов: SSE-стрим → window-событие "tickets-changed" (ADR-003) */}
      {!isDemoMode() && <TicketRealtimeBridge viewer={{ id: session.id, role: session.role }} />}
      {/* Временный пароль: обязательная смена сразу после входа */}
      <PasswordChangeGuard />
    </SidebarProvider>
  );
}