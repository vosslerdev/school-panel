import { AbsencesPage } from "@/components/AbsencesPage";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  // Администратору сначала выбирается преподаватель, затем его занятия и
  // отметки; преподаватель видит только своё.
  return (
    <AbsencesPage
      teacherId={session.role === "ADMIN" ? 0 : session.id}
      canPick={session.role === "ADMIN"}
    />
  );
}
