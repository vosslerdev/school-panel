import { requireRole } from "@/lib/require-session";
import { getReleases } from "@/lib/releases";
import { WorkspaceDashboard } from "@/components/WorkspaceDashboard";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  return (
    <WorkspaceDashboard
      teacherId={session.id}
      canPick={session.role === "ADMIN"}
      releases={getReleases()}
    />
  );
}
