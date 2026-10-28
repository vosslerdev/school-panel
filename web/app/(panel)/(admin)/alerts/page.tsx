import { requireRole } from "@/lib/require-session";
import { AlertsBoard } from "@/components/AlertsBoard";

export const dynamic = "force-dynamic";

// Алерты администратора: обращения преподавателей из «Помощи».
export default async function Page() {
  await requireRole(["ADMIN", "DEAN_ADMIN"]);
  return <AlertsBoard />;
}
