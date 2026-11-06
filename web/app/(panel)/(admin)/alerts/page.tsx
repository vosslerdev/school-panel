import { requireRole } from "@/lib/require-session";
import { AlertsBoard } from "@/components/AlertsBoard";

export const dynamic = "force-dynamic";

// Алерты администратора: обращения преподавателей из «Помощи».
// Роль передаётся доске: удаление доступно только глобальному ADMIN.
export default async function Page() {
  const session = await requireRole(["ADMIN", "DEAN_ADMIN"]);
  return <AlertsBoard role={session.role} />;
}
