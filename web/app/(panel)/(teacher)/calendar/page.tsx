import { ScheduleCalendar } from "@/components/ScheduleCalendar";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  // Администратору календарь открывается на его учётку, как и кабинет.
  return <ScheduleCalendar teacherId={session.id} />;
}
