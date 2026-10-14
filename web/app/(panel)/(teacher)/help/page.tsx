import { requireRole } from "@/lib/require-session";
import { KnowledgeBase } from "@/components/KnowledgeBase";

export const dynamic = "force-dynamic";

// База знаний: описание ролей, модулей и инструкций. Админские статьи
// показываются только администратору.
export default async function Page() {
  const session = await requireRole(["ADMIN", "TEACHER", "STUDENT"]);
  return <KnowledgeBase role={session.role} />;
}
