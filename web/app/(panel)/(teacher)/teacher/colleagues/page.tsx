import { requireRole } from "@/lib/require-session";
import { getColleagues } from "@/lib/teacher";
import { ColleaguesList } from "@/components/ColleaguesList";

export const dynamic = "force-dynamic";

// Коллеги: профили преподавателей, которые преподаватель видит по правам
// роли TEACHER (ФИО, должность, кабинет, телефон, аватар, «о себе» и подарки).
// Почта коллег не отдаётся — она в app_user, куда у роли нет доступа.
// Поиск и страницы приходят параметрами: q и page.
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  const params = await searchParams;
  const q = (params.q ?? "").slice(0, 100);
  const page = Number(params.page ?? 1);
  const data = await getColleagues(session.id, { q, page: Number.isFinite(page) ? page : 1 });
  return <ColleaguesList items={data.items} total={data.total} page={data.page} pages={data.pages} q={q} />;
}