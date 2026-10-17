"use client";

import { usePathname } from "next/navigation";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

const TITLES: Record<string, string> = {
  "/": "Обзор",
  "/teachers": "Преподаватели",
  "/students": "Студенты",
  "/groups": "Группы",
  "/disciplines": "Дисциплины",
  "/classes": "Занятия",
  "/departments": "Кафедры",
  "/deaneries": "Деканаты",
  "/admin/devices": "Устройства",
  "/admin/users": "Все пользователи",
  "/admin/audit": "Журнал действий",
  "/admin/import": "Импорт расписания",
  "/access-keys": "Коды и ключи входа",
  "/help": "База знаний",
  "/help/ticket": "Создать тикет",
  "/alerts": "Алерты",
  "/workspace": "Дашборд",
  "/calendar": "Календарь",
  "/planning": "Планирование",
  "/teacher/curator": "Кураторство",
  "/teacher/colleagues": "Мои коллеги",
  "/teacher/profile": "Мой профиль",
  "/profile": "Аккаунты",
  "/health": "Проверка связи",
};

export function PanelBreadcrumb() {
  const pathname = usePathname();
  const title = TITLES[pathname] ?? "Страница";

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem className="hidden md:block">
          <span className="text-muted-foreground">Учёт посещаемости</span>
        </BreadcrumbItem>
        {pathname !== "/" && (
          <>
            <BreadcrumbSeparator className="hidden md:block" />
            <BreadcrumbItem>
              <BreadcrumbPage>{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        )}
        {pathname === "/" && (
          <BreadcrumbItem>
            <BreadcrumbPage>{title}</BreadcrumbPage>
          </BreadcrumbItem>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}