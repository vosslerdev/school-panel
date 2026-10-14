import { requireRole } from "@/lib/require-session";
import { TicketForm } from "@/components/TicketForm";

export const dynamic = "force-dynamic";

// Тикеты поддержки преподавателя: форма обращения и ответы администратора.
export default async function Page() {
  await requireRole(["TEACHER"]);
  return <TicketForm />;
}
