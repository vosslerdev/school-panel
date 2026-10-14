import { requireRole } from "@/lib/require-session";
import { getMyProfile } from "@/lib/profile";
import { MyProfileEditor } from "@/components/MyProfileEditor";

export const dynamic = "force-dynamic";

// Личный профиль: аватар, контакты, соцблок. Один модуль для преподавателя
// и администратора (открывается из меню пользователя, «Профиль»).
export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  const profile = await getMyProfile(session.id);
  return <MyProfileEditor profile={profile} isTeacher={session.role === "TEACHER"} />;
}
