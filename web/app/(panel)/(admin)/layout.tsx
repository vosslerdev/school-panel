import { redirect } from "next/navigation";

import { requireSession } from "@/lib/require-session";

// Управление данными доступно администраторам (AGENTS.md, «Роли и доступ»):
// глобальному ADMIN и администратору деканата DEAN_ADMIN (ADR-001) — его
// границы держат permissions роли в Hasura metadata, клиентский обход
// доступа к чужим данным не даёт.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  if (!session) return null;
  if (session.role !== "ADMIN" && session.role !== "DEAN_ADMIN") {
    // Преподавателю вместо отказа показываем его рабочее место.
    redirect(session.role === "TEACHER" ? "/workspace" : "/forbidden");
  }
  return <>{children}</>;
}