import { StudentsTab } from "@/components/TeacherWorkspace";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requireRole(["TEACHER", "ADMIN"]);
  return <StudentsTab />;
}
