import { requireRole } from "@/lib/require-session";
import { WorkspaceDashboard } from "@/components/WorkspaceDashboard";

export const dynamic = "force-dynamic";

// Дашборд: преподаватель видит метрики своих предметов, администратору
// дополнительно доступна вкладка «Система» (API, активные пользователи, CPU/RAM).
export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  return (
    <WorkspaceDashboard
      teacherId={session.id}
      canPick={session.role === "ADMIN"}
      systemTab={session.role === "ADMIN"}
      adminOnly={session.role === "ADMIN"}
    />
  );
}
