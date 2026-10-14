import { AbsencesTab } from "@/components/TeacherWorkspace";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  return <AbsencesTab teacherId={session.id} />;
}
