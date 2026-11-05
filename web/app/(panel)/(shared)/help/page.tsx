import { requireRole } from "@/lib/require-session";
import { KnowledgeBase } from "@/components/KnowledgeBase";

export const dynamic = "force-dynamic";

// База знаний: описание ролей, модулей и инструкций. Админские статьи
// показываются глобальному администратору и администратору деканата.
export default async function Page() {
  const session = await requireRole(["ADMIN", "TEACHER", "DEAN_ADMIN"]);
  return <KnowledgeBase role={session.role} />;
}
