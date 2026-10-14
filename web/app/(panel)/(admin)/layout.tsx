import { redirect } from "next/navigation";

import { requireSession } from "@/lib/require-session";

// Управление данными доступно только администратору (AGENTS.md, «Роли и доступ»).
// Граница дублируется на сервере: те же права заданы permissions роли ADMIN
// в Hasura metadata, клиентский обход не даёт доступа к данным.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  if (!session) return null;
  if (session.role !== "ADMIN") {
    // Преподавателю вместо отказа показываем его рабочее место.
    redirect(session.role === "TEACHER" ? "/workspace" : "/forbidden");
  }
  return <>{children}</>;
}