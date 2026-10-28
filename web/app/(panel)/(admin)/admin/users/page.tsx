import { requireRole } from "@/lib/require-session";
import { getAllUsers, MAX_ADMINS } from "@/lib/users";
import { AllUsersList } from "@/components/AllUsersList";
import type { Role } from "@/lib/jwt";

export const dynamic = "force-dynamic";

const ROLES: Role[] = ["ADMIN", "TEACHER", "DEAN_ADMIN"];

// Учётные записи администраторов и преподавателей. ADMIN видит всех,
// DEAN_ADMIN — пользователей своего деканата через role permissions.
// Студентов здесь нет: учётные записи им не выдаются. Поиск, фильтр роли
// и страницы приходят параметрами: q, role, page.
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; page?: string }>;
}) {
  const session = await requireRole(["ADMIN", "DEAN_ADMIN"]);
  const params = await searchParams;
  const q = (params.q ?? "").slice(0, 100);
  const role = ROLES.find((r) => r === params.role) ?? "ALL";
  const page = Number(params.page ?? 1);
  const data = await getAllUsers({ q, role, page: Number.isFinite(page) ? page : 1 });
  return (
    <AllUsersList
      items={data.items}
      total={data.total}
      page={data.page}
      pages={data.pages}
      counts={data.counts}
      role={role}
      q={q}
      maxAdmins={MAX_ADMINS}
      actorRole={session.role}
      actorDeaneryId={session.deaneryId ?? null}
    />
  );
}