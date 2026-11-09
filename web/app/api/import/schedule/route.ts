import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

import { sessionActor, writeAudit } from "@/lib/audit";
import { applyImport, buildPreview } from "@/lib/import-apply";
import { parseScheduleWorkbook } from "@/lib/import-schedule";
import { getSession } from "@/lib/session";

// Импорт расписания деканата: шаг 1 — загрузка файла и предпросмотр,
// шаг 2 — подтверждённая запись. Разбор файла — lib/import-schedule.ts,
// сопоставление с базой и запись — lib/import-apply.ts.

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || (session.role !== "ADMIN" && session.role !== "DEAN_ADMIN")) {
    return NextResponse.json({ errors: [{ message: "Доступ только для администратора" }] }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") ?? "";

  // --- Шаг 1: разбор файла → предпросмотр ---
  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ errors: [{ message: "Файл не передан" }] });
    }
    try {
      const parsed = await parseScheduleWorkbook(await file.arrayBuffer());
      const { matched, missing_teachers } = await buildPreview(parsed.classes, parsed.years);
      return NextResponse.json({
        data: {
          title: parsed.title,
          faculty: parsed.faculty,
          education_form: parsed.education_form,
          years: parsed.years,
          groups: parsed.groups,
          splits: parsed.splits,
          total: matched.length,
          importable: matched.filter((c) => !c.skip_reason).length,
          duplicates: matched.filter((c) => c.duplicate).length,
          skipped_cells: parsed.skipped,
          missing_teachers,
          classes: matched,
        },
      });
    } catch (e) {
      return NextResponse.json({
        errors: [{ message: e instanceof Error ? e.message : String(e) }],
      });
    }
  }

  // --- Шаг 2: подтверждённый импорт ---
  const body = await req.json().catch(() => ({}));
  if (body.action !== "apply") {
    return NextResponse.json({ errors: [{ message: "Неизвестное действие" }] });
  }
  if (!Array.isArray(body.classes) || body.classes.length === 0) {
    return NextResponse.json({ errors: [{ message: "Нет записей для импорта" }] });
  }

  // ADR-001: создаваемые группы привязываются к деканату. DEAN_ADMIN — только
  // свой (значению из клиента доверять нельзя), ADMIN выбирает в UI.
  const deaneryId = session.role === "DEAN_ADMIN" ? session.deaneryId : Number(body.deaneryId);
  if (!deaneryId || !Number.isInteger(deaneryId)) {
    return NextResponse.json({ errors: [{ message: "Укажите деканат для создаваемых групп" }] });
  }

  try {
    const result = await applyImport({
      classes: body.classes,
      createTeachers: Array.isArray(body.create_teachers) ? body.create_teachers : [],
      deaneryId,
    });
    await writeAudit(sessionActor(session), {
      action: "import",
      entity: "class",
      summary:
        `Импорт расписания: занятий ${result.created_classes}, дисциплин ${result.created_disciplines}, ` +
        `преподавателей ${result.created_teachers}, групп ${result.created_groups}, ` +
        `дубликатов пропущено ${result.duplicates}`,
    });
    revalidatePath("/", "page");
    revalidatePath("/workspace", "page");
    return NextResponse.json({ data: result });
  } catch (e) {
    return NextResponse.json({
      errors: [{ message: e instanceof Error ? e.message : String(e) }],
    });
  }
}