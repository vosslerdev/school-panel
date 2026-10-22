"use client";

import { useState } from "react";
import { FileDown, FileSpreadsheet } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import type { ReportKind } from "@/lib/reports";

/**
 * Кнопки выгрузки отчёта (Excel и CSV). Файл собирает сервер — `/api/reports/export`
 * читает те же данные, что и страница, и отдаёт вложение; здесь остаётся только
 * сохранить его. Название файла берём из Content-Disposition, чтобы на диске
 * было «Пропуски_по_предметам_и_группам_15_окт_2026.xlsx».
 */
export function ReportButtons({
  kind,
  groupId,
  studentId,
  onlyWithAbsences,
  dateFrom,
  dateTo,
  includeArchived,
  className,
}: {
  kind: ReportKind;
  /** сводка может быть по одной группе */
  groupId?: number | null;
  studentId?: number;
  /** ведомость только по тем, у кого есть пропуски */
  onlyWithAbsences?: boolean;
  /** период пропусков (YYYY-MM-DD) — тем же фильтром, что на странице */
  dateFrom?: string;
  dateTo?: string;
  /** включить выпущенные группы и архив */
  includeArchived?: boolean;
  className?: string;
}) {
  const [busy, setBusy] = useState<"xlsx" | "csv" | null>(null);

  const download = async (format: "xlsx" | "csv") => {
    setBusy(format);
    try {
      const res = await fetch("/api/reports/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          format,
          group_id: groupId ?? null,
          student_id: studentId ?? null,
          only_with_absences: Boolean(onlyWithAbsences),
          date_from: dateFrom ?? null,
          date_to: dateTo ?? null,
          include_archived: Boolean(includeArchived),
        }),
      });

      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as
          | { errors?: { message: string }[] }
          | null;
        toast({
          message: "Не удалось выгрузить отчёт",
          state: "error",
          description: (payload?.errors ?? []).map((e) => e.message).join("; "),
        });
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const name = /filename\*=UTF-8''([^;]+)/.exec(disposition);
      const filename = name ? decodeURIComponent(name[1]) : `report.${format}`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast({ message: `Файл сохранён: ${filename}`, state: "success" });
    } catch (e) {
      toast({
        message: "Не удалось выгрузить отчёт",
        state: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={`flex items-center gap-1.5 ${className ?? ""}`}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="no-print"
        disabled={busy !== null}
        data-sound="command"
        onClick={() => void download("xlsx")}
      >
        {busy === "xlsx" ? <Spinner /> : <FileSpreadsheet className="size-3.5" />}
        Excel
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="no-print"
        disabled={busy !== null}
        data-sound="command"
        onClick={() => void download("csv")}
      >
        {busy === "csv" ? <Spinner /> : <FileDown className="size-3.5" />}
        CSV
      </Button>
    </div>
  );
}