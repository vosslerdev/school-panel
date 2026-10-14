import { requireRole } from "@/lib/require-session";

// Кабинет преподавателя (P1.3): собственное расписание, предметы и студенты.
export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  await requireRole(["TEACHER", "ADMIN"]);
  return <>{children}</>;
}
