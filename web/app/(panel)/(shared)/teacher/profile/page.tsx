import { requireRole } from "@/lib/require-session";
import { getMyProfile } from "@/lib/profile";
import { ChangePasswordCard } from "@/components/ChangePasswordCard";
import { MyProfileEditor } from "@/components/MyProfileEditor";

export const dynamic = "force-dynamic";

// Личный профиль: аватар, контакты, соцблок и пароль. Общий модуль для
// преподавателя, глобального администратора и администратора деканата.
// Пароль задаётся здесь же: преподаватель, вошедший по ключу, придумывает его
// сам (поле «Текущий пароль» — пустым); пароль можно и не задавать.
export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN", "DEAN_ADMIN"]);
  const profile = await getMyProfile(session.id);
  return (
    <div className="grid gap-6">
      <MyProfileEditor profile={profile} isTeacher={session.role === "TEACHER"} />
      <ChangePasswordCard />
    </div>
  );
}
