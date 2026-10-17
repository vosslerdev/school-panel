import { SubjectsManager } from "@/components/SubjectsManager";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  // Администратору сначала выбирается преподаватель, затем ведутся его
  // предметы; преподаватель ведёт только свои.
  return (
    <SubjectsManager
      teacherId={session.role === "ADMIN" ? 0 : session.id}
      canPick={session.role === "ADMIN"}
    />
  );
}
