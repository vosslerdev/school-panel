import { NextResponse } from "next/server";

import { getSession } from "@/lib/session";
import { getProfileCard } from "@/lib/teacher";

/**
 * Подробная визитка человека для модального окна «Подробнее» — тем же, что
 * администратор открывает на странице «Все пользователи», но и для
 * преподавателя («Мои коллеги»). Отдаёт строку `teacher` по точному id; почта
 * закрыта, она лежит в `app_user` и в маршрут не попадает вовсе.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, data: null }, { status: 401 });
  }
  const { id } = await ctx.params;
  const personId = Number(id);
  if (!Number.isInteger(personId) || personId <= 0) {
    return NextResponse.json({ errors: [{ message: "Человек не найден" }] }, { status: 400 });
  }
  const card = await getProfileCard(personId);
  if (!card) {
    return NextResponse.json({ errors: [{ message: "Профиль не найден" }] }, { status: 404 });
  }
  return NextResponse.json({ ok: true, data: { card } });
}
