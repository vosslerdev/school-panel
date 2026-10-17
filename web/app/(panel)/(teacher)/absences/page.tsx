import { AbsencesTab } from "@/components/TeacherWorkspace";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  // Администратору сначала выбирается преподаватель, затем его занятия и
  // отметки; преподаватель видит только своё.
  return (
    <AbsencesTab
      teacherId={session.role === "ADMIN" ? 0 : session.id}
      canPick={session.role === "ADMIN"}
    />
  );
}
