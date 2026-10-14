import { NextResponse } from "next/server";

import { getSession } from "@/lib/session";

/** Текущий пользователь для клиентских компонентов (имя, email, роль). */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, data: null }, { status: 401 });
  }
  return NextResponse.json({
    ok: true,
    data: { user: { id: session.id, email: session.email, role: session.role, name: session.name } },
  });
}
