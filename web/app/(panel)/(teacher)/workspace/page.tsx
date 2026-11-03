import { WorkspaceDashboard } from "@/components/WorkspaceDashboard";
import { toActivityEvents } from "@/components/ActivityFeed";
import { getDashboardActivity } from "@/lib/audit";
import { requireRole } from "@/lib/require-session";
import { getReleases } from "@/lib/releases";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  // Преподаватель видит только собственные действия: чтение audit_log идёт
  // от admin secret с фильтром по actor_id (см. getDashboardActivity).
  const activity = toActivityEvents(await getDashboardActivity({ actorId: session.id, limit: 20 }));
  return (
    <WorkspaceDashboard
      teacherId={session.id}
      canPick={session.role === "ADMIN"}
      releases={getReleases()}
      activity={activity}
    />
  );
}
