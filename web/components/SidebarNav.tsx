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

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar";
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
  ...props
}: { role: Role; user: SessionUser } & React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const activeTickets = useActiveTicketCount(role === "ADMIN" || role === "DEAN_ADMIN");

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" className="data-[slot=sidebar-menu-button]:p-1.5">
              <Link href="/">
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-sidebar-primary text-[11px] font-bold text-sidebar-primary-foreground">
                  УП
                </span>
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-sm font-semibold">Учёт посещаемости</span>
                  <span className="truncate text-xs font-normal text-muted-foreground">
                    {ROLE_LABEL[role]}
                  </span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {visibleGroups(role).map((group) => (
          <SidebarGroup key={group.title}>
            <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const active = item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton asChild tooltip={item.label} isActive={active}>
                        <Link href={item.href}>
                          <item.icon />
                          <span>{item.label}</span>
                          {item.href === "/alerts" && activeTickets > 0 && (
                            <span
                              role="img"
                              aria-label={`Активных обращений: ${activeTickets}`}
                              title={`Активных обращений: ${activeTickets}`}
                              className="ml-auto size-2 shrink-0 rounded-full bg-destructive group-data-[collapsible=icon]:hidden"
                            />
                          )}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarSeparator className="mx-2" />
        {/* мини-календарь — только администратору и преподавателю */}
        {(role === "ADMIN" || role === "TEACHER") && <SidebarCalendar />}
        <UserMenu user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}