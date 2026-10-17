import { ScheduleCalendar } from "@/components/ScheduleCalendar";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  // Администратору сначала выбирается преподаватель (разбор тикетов), затем
  // открывается его расписание; преподаватель видит только своё.
  return (
    <ScheduleCalendar
      teacherId={session.role === "ADMIN" ? 0 : session.id}
      canPick={session.role === "ADMIN"}
    />
  );
}
