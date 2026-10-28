import { NextRequest, NextResponse } from "next/server";

import { getSession } from "@/lib/session";
import { getMyProfile, saveMyProfile, type ProfileInput } from "@/lib/profile";
import { gql } from "@/lib/graphql";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ errors: [{ message: "Не авторизован" }] }, { status: 401 });
  }
  if (session.role !== "TEACHER" && session.role !== "ADMIN" && session.role !== "DEAN_ADMIN") {
    return NextResponse.json({ errors: [{ message: "Недостаточно прав" }] }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const action: string = body.action ?? "";

  try {
    if (action === "get") {
      const data = await getMyProfile(session.id);
      return NextResponse.json({ data });
    }
    if (action === "save") {
      await saveMyProfile(session.id, session.role, (body.data ?? {}) as ProfileInput, gql);
      return NextResponse.json({ data: { ok: true } });
    }
    return NextResponse.json({ errors: [{ message: "Неизвестное действие" }] });
  } catch (e) {
    return NextResponse.json({
      errors: [{ message: e instanceof Error ? e.message : String(e) }],
    });
  }
}
