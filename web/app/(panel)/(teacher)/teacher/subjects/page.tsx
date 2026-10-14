import { SubjectsManager } from "@/components/SubjectsManager";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  return <SubjectsManager teacherId={session.id} />;
}
