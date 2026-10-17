import { PlanningPanel } from "@/components/PlanningPanel";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  // Администратор планирует за любого преподавателя — как в кабинете.
  return <PlanningPanel teacherId={session.id} canSwitchTeacher={session.role === "ADMIN"} />;
}