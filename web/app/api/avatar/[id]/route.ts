import { NextRequest, NextResponse } from "next/server";

import { readAvatarFile } from "@/lib/avatar";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// Отдача аватара файлом вместо data URL в HTML. Ссылка содержит версию
// (?v=N), поэтому ответ иммутабельный и браузер держит его в кэше до смены
// картинки. Доступ — как у профилей: любая авторизованная роль.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ errors: [{ message: "Не авторизован" }] }, { status: 401 });
  }

  const { id } = await params;
  const avatarId = Number(id);
  const version = Number(req.nextUrl.searchParams.get("v") ?? 1);

  const file = await readAvatarFile(avatarId, version);
  if (!file) {
    return NextResponse.json({ errors: [{ message: "Аватар не найден" }] }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.mime,
      "Content-Length": String(file.bytes.length),
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}