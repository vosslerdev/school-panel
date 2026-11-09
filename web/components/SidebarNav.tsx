"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Archive,
  BellRing,
  BookMarked,
  BookOpen,
  ClipboardCheck,
  Building2,
  CalendarClock,
  CalendarDays,
  CalendarX,
  GraduationCap,
  FileSpreadsheet,
  KeyRound,
  Landmark,
  LifeBuoy,
  Presentation,
  ScrollText,
  Smartphone,
  UserPlus,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { cn } from "cn";

import { NavRail } from "@/components/panelui/nav-rail";
import { Sidebar, useSidebar } from "@/components/ui/sidebar";
import { SidebarCalendar } from "@/components/SidebarCalendar";
import { UserMenu } from "@/components/UserMenu";
import { Role } from "@/lib/jwt";
import { useActiveTicketCount } from "@/hooks/use-active-ticket-count";

export interface SessionUser {
  email: string;
  role: Role;
  name: string | null;
  avatar: string | null;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV: NavGroup[] = [
  {
    title: "Данные",
    items: [
      { href: "/teachers", label: "Преподаватели", icon: UsersRound },
      { href: "/students", label: "Студенты", icon: GraduationCap },
      { href: "/groups", label: "Группы", icon: Users },
      { href: "/disciplines", label: "Дисциплины", icon: BookOpen },
      { href: "/classes", label: "Занятия", icon: CalendarDays },
      { href: "/departments", label: "Кафедры", icon: Building2 },
      { href: "/deaneries", label: "Деканаты", icon: Landmark },
      { href: "/admin/import", label: "Импорт расписания", icon: FileSpreadsheet },
    ],
  },
  {
    title: "Преподавателю",
    items: [
      { href: "/workspace", label: "Дашборд", icon: Presentation },
      { href: "/calendar", label: "Календарь", icon: CalendarX },
      { href: "/planning", label: "Планирование", icon: CalendarClock },
      { href: "/absences", label: "Пропуски", icon: ClipboardCheck },
      { href: "/teacher/subjects", label: "Предметы", icon: BookOpen },
      { href: "/teacher/students", label: "Студенты", icon: Users },
      { href: "/teacher/curator", label: "Кураторство", icon: UserPlus },
      { href: "/teacher/archive", label: "Архив", icon: Archive },
      { href: "/teacher/colleagues", label: "Коллеги", icon: UsersRound },
    ],
  },
  {
    title: "Доступ",
    items: [
      { href: "/admin/users", label: "Все пользователи", icon: UsersRound },
      { href: "/alerts", label: "Алерты", icon: BellRing },
      { href: "/admin/audit", label: "Журнал действий", icon: ScrollText },
      { href: "/admin/devices", label: "Устройства", icon: Smartphone },
      { href: "/access-keys", label: "Ключи входа", icon: KeyRound },
      { href: "/profile", label: "Аккаунты", icon: UserRound },
    ],
  },
  {
    title: "Система",
    items: [{ href: "/health", label: "Проверка связи", icon: Activity }],
  },
  {
    title: "Помощь",
    items: [
      { href: "/help", label: "База знаний", icon: BookMarked },
      { href: "/help/ticket", label: "Создать тикет", icon: LifeBuoy },
    ],
  },
];

const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "панель администратора",
  TEACHER: "кабинет преподавателя",
  DEAN_ADMIN: "администратор деканата",
};

/** Навигация администратора: все разделы; «Обзор» сворачивается в «Систему». */
function adminGroups(): NavGroup[] {
  // У администратора «Дашборд» (состояние системы и метрики любого
  // преподавателя) переезжает в группу «Система» — отдельной группы
  // «Обзор» больше нет.
  const dashboard = NAV.flatMap((g) => g.items).find((i) => i.href === "/workspace");
  const out: NavGroup[] = [];
  for (const g of NAV) {
    if (g.title === "Преподавателю") {
      const rest = g.items.filter((i) => i.href !== "/workspace");
      if (rest.length) out.push({ ...g, items: rest });
      continue;
    }
    if (g.title === "Система" && dashboard) {
      out.push({ ...g, items: [dashboard, ...g.items] });
      continue;
    }
    out.push(g);
  }
  return out;
}

/** Пункты по роли: администратору показываем все. */
function visibleGroups(role: Role): NavGroup[] {
  if (role === "ADMIN") {
    return adminGroups();
  }
  if (role === "DEAN_ADMIN") {
    // как у ADMIN, но управление деканатами — глобальная структура (ADR-001);
    // «Кафедры» остаются: permissions скоупят их своим деканатом
    return adminGroups()
      .map((g) => ({ ...g, items: g.items.filter((i) => i.href !== "/deaneries") }))
      .filter((g) => g.items.length > 0);
  }
  if (role === "TEACHER") {
    return NAV.filter((g) => g.title !== "Данные" && g.title !== "Доступ" && g.title !== "Система");
  }
  // студенту — база знаний и проверка связи
  return NAV.filter((g) => g.title === "Помощь" || g.title === "Система").map((g) =>
    g.title === "Помощь"
      ? { ...g, items: g.items.filter((i) => i.href !== "/help/ticket") }
      : g,
  );
}

export function SidebarNav({
  role,
  user,
  className,
  style,
  ...props
}: { role: Role; user: SessionUser } & React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const { state, isMobile, setOpen } = useSidebar();
  const activeTickets = useActiveTicketCount(role === "ADMIN" || role === "DEAN_ADMIN");
  const collapsed = state === "collapsed" && !isMobile;

  return (
    <Sidebar
      collapsible="icon"
      className={cn("border-r-0 bg-background p-2", className)}
      style={{ "--sidebar-width-icon": "4.5rem", ...style } as React.CSSProperties}
      {...props}
    >
      <NavRail
        aria-label="Основная навигация"
        collapsed={collapsed}
        onCollapsedChange={(nextCollapsed) => setOpen(!nextCollapsed)}
        expandedWidth="100%"
        className="h-full overflow-y-auto max-md:rounded-none max-md:ring-0 max-md:dark:ring-0"
      >
        <NavRail.Header>
          <NavRail.Brand
            href="/"
            render={<Link href="/" />}
            label={`Учёт посещаемости — ${ROLE_LABEL[role]}`}
            icon={<span className="text-[11px] font-bold">УП</span>}
          >
            <span className="grid leading-tight">
              <span className="truncate">Учёт посещаемости</span>
              <span className="truncate text-xs font-normal text-muted-foreground">
                {ROLE_LABEL[role]}
              </span>
            </span>
          </NavRail.Brand>
          <NavRail.Trigger
            className="max-md:hidden"
            expandLabel="Развернуть навигацию"
            collapseLabel="Свернуть навигацию"
          />
        </NavRail.Header>

        {visibleGroups(role).map((group) => (
          <NavRail.Group key={group.title} label={group.title}>
            {group.items.map((item) => {
              const active = item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
              const hasActiveTickets = item.href === "/alerts" && activeTickets > 0;
              return (
                <NavRail.Item
                  key={item.href}
                  href={item.href}
                  render={<Link href={item.href} />}
                  active={active}
                  icon={<item.icon />}
                  label={hasActiveTickets ? `Алерты, активных обращений: ${activeTickets}` : item.label}
                >
                  {item.label}
                  {hasActiveTickets && (
                    <NavRail.Badge
                      title={`Активных обращений: ${activeTickets}`}
                      className="bg-destructive/10 text-destructive group-data-[active]/item:bg-destructive/15 group-data-[active]/item:text-destructive group-data-[icons-only]/item:bg-destructive"
                    >
                      {activeTickets}
                    </NavRail.Badge>
                  )}
                </NavRail.Item>
              );
            })}
          </NavRail.Group>
        ))}

        <NavRail.Footer>
          <NavRail.Separator className="mb-1" />
          {(role === "ADMIN" || role === "TEACHER") && <SidebarCalendar />}
          <UserMenu user={user} />
        </NavRail.Footer>
      </NavRail>
    </Sidebar>
  );
}