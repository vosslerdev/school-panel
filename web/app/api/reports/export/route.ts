import { NextRequest, NextResponse } from "next/server";

import { sessionActor, writeAudit } from "@/lib/audit";
import { buildReport, renderCsv, renderXlsx, reportFileName, type ReportKind } from "@/lib/reports";
import { parseAbsencesRange } from "@/lib/teacher";
import { getSession } from "@/lib/session";

// Выгрузка отчётов в Excel и CSV. Файл собирает сервер: он читает ровно те
// же данные, что и страницы отчётов, поэтому файл и экран не расходятся и
// браузеру не достаётся лишняя копия всего списка.
//
// Чтение широкое (П2): сводку и ведомость видят и преподаватель, и
// администратор; чужие строки запрос не раскрывает — ограничения задают
// permissions роли, а не этот маршрут.

const KINDS: ReportKind[] = ["summary", "students", "student"];

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ errors: [{ message: "Не авторизован" }] }, { status: 401 });
  }
  if (session.role !== "TEACHER" && session.role !== "ADMIN") {
    return NextResponse.json({ errors: [{ message: "Недостаточно прав" }] }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const kind = KINDS.find((k) => k === body.kind) ?? "summary";
  const format = body.format === "csv" ? "csv" : "xlsx";
  const groupId = body.group_id ? Number(body.group_id) : null;
  const studentId = body.student_id ? Number(body.student_id) : undefined;

  try {
    // Период применяется к сводке и ведомости по студентам; неизвестные форматы
    // отбрасываются в parseAbsencesRange, файл остаётся консистентен экрану.
    const table = await buildReport(kind, {
      groupId: Number.isFinite(groupId as number) ? groupId : null,
      onlyWithAbsences: Boolean(body.only_with_absences),
      studentId,
      actorEmail: session.email,
      range: parseAbsencesRange(body.date_from, body.date_to),
      includeArchived: Boolean(body.include_archived),
    });

    const stem = reportFileName(kind, kind === "student" ? table.title.replace(/^Пропуски — /, "") : undefined);
    const filename = `${stem}.${format}`;
    const content = format === "csv" ? renderCsv(table) : await renderXlsx(table);

    await writeAudit(sessionActor(session), {
      action: "report_export",
      entity: "status",
      summary: `Выгрузка отчёта «${table.title}»: ${table.rows.length} строк, ${format.toUpperCase()}`,
      meta: { kind, format, rows: table.rows.length },
    });

    return new NextResponse(content as BodyInit, {
      headers: {
        "Content-Type":
          format === "csv"
            ? "text/csv; charset=utf-8"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="report.${format}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return NextResponse.json({
      errors: [{ message: e instanceof Error ? e.message : String(e) }],
    });
  }
}