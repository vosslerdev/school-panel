import "server-only";

import ExcelJS from "exceljs";

import { gql, type Runner } from "@/lib/graphql";
import { getAbsencesDetail, getGroupsOverview, getStudentAbsences } from "@/lib/teacher";
import type { AbsencesRange } from "@/lib/teacher";

// Выгрузка отчётов в Excel и CSV. Данные собираются на сервере тем же
// способом, что и сами страницы (те же функции из lib/teacher.ts), поэтому
// файл и отчёт на экране не могут разойтись, а преподаватель получает ровно
// тот отчёт, который видит. Чтение широкое — это П2: сводка и ведомость
// показываются всем группам.
//
// CSV отдаётся с BOM и разделителем «;» — иначе Excel в русской локали
// открывает файл кракозябрами и одной колонкой.

export type ReportKind = "summary" | "students" | "student";

export interface ReportColumn {
  title: string;
  width: number;
  /** числовые колонки выравниваем вправо */
  numeric?: boolean;
}

export interface ReportSection {
  title: string;
  columns: ReportColumn[];
  rows: (string | number)[][];
  total?: (string | number)[];
}

export interface ReportTable extends ReportSection {
  sheet: string;
  /** подпись под заголовком: кто и когда сформировал */
  subtitle: string;
  /** дополнительные таблицы после основной */
  appendices?: ReportSection[];
}

const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

function formattedToday(): string {
  const now = new Date();
  return `${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
}

/** Имя файла без расширения: «Пропуски_по_предметам_15_октября_2026». */
export function reportFileName(kind: ReportKind, extra?: string): string {
  const now = new Date();
  const stamp = `${String(now.getDate()).padStart(2, "0")}_${MONTHS[now.getMonth()].slice(0, 3)}_${now.getFullYear()}`;
  const base =
    kind === "summary"
      ? "Пропуски_по_предметам_и_группам"
      : kind === "students"
        ? "Ведомость_пропусков_по_студентам"
        : `Пропуски_${extra ?? "студента"}`;
  return `${base}_${stamp}`;
}

function ru(value: string | number): string {
  return typeof value === "number" ? String(value) : value;
}

/** Детальный журнал пропусков, статистика студентов и сводка по предметам. */
export async function summaryReport(
  opts: { groupId?: number | null; actorEmail: string; range?: AbsencesRange },
  run: Runner = gql,
): Promise<ReportTable> {
  const all = await getAbsencesDetail(opts.range ?? {}, run);
  const details = opts.groupId ? all.filter((row) => row.group_id === opts.groupId) : all;
  const total = details.length;
  const period = opts.range?.from || opts.range?.to
    ? `Период: с ${opts.range.from ?? "начала"} по ${opts.range.to ?? "сегодня"} · `
    : "Период: всё время · ";

  const studentTally = new Map<string, { student: string; group: string; absences: number }>();
  const subjectTally = new Map<string, { discipline: string; group: string; absences: number }>();
  for (const row of details) {
    const studentKey = `${row.student_id}:${row.group_id}`;
    const student = studentTally.get(studentKey) ?? { student: row.student, group: row.group, absences: 0 };
    student.absences += 1;
    studentTally.set(studentKey, student);

    const subjectKey = `${row.group_id}:${row.discipline}`;
    const subject = subjectTally.get(subjectKey) ?? {
      discipline: row.discipline,
      group: row.group,
      absences: 0,
    };
    subject.absences += 1;
    subjectTally.set(subjectKey, subject);
  }

  const students = [...studentTally.values()].sort(
    (a, b) => b.absences - a.absences || a.student.localeCompare(b.student),
  );
  const subjects = [...subjectTally.values()].sort(
    (a, b) => b.absences - a.absences || a.discipline.localeCompare(b.discipline),
  );

  return {
    sheet: "Пропуски",
    title: opts.groupId
      ? `Пропуски по предметам и группам — ${details[0]?.group ?? "выбранная группа"}`
      : "Пропуски по предметам и группам",
    subtitle: `${period}Сформировано ${formattedToday()} · ${opts.actorEmail}`,
    columns: [
      { title: "Студент", width: 34 },
      { title: "Группа", width: 18 },
      { title: "Дата", width: 14 },
      { title: "Время", width: 16 },
      { title: "Предмет", width: 46 },
      { title: "Аудитория", width: 16 },
      { title: "Преподаватель", width: 34 },
    ],
    rows: details.map((row) => [
      row.student,
      row.group,
      row.date,
      `${row.time_start.slice(0, 5)}–${row.time_end.slice(0, 5)}`,
      row.discipline,
      row.room,
      row.teacher_name ?? "—",
    ]),
    total: ["Итого пропусков", "", "", "", "", "", total],
    appendices: [
      {
        title: "Статистика по студентам",
        columns: [
          { title: "Студент", width: 34 },
          { title: "Группа", width: 18 },
          { title: "Пропущено пар", width: 16, numeric: true },
          { title: "Доля всех пропусков", width: 20 },
        ],
        rows: students.map((row) => [
          row.student,
          row.group,
          row.absences,
          `${total ? ((row.absences / total) * 100).toFixed(1).replace(".", ",") : "0"}%`,
        ]),
        total: ["Итого", "", total, total ? "100%" : "0%"],
      },
      {
        title: "Сводка по предметам",
        columns: [
          { title: "Предмет", width: 46 },
          { title: "Группа", width: 18 },
          { title: "Пропусков", width: 12, numeric: true },
        ],
        rows: subjects.map((row) => [row.discipline, row.group, row.absences]),
        total: ["Итого", "", total],
      },
    ],
  };
}

/** Ведомость по всем группам: студент · группа · пропусков. */
export async function studentsReport(
  opts: { onlyWithAbsences?: boolean; actorEmail: string; range?: AbsencesRange; includeArchived?: boolean },
  run: Runner = gql,
): Promise<ReportTable> {
  const overview = await getGroupsOverview(opts.range ?? {}, { includeArchived: opts.includeArchived }, run);
  const period = opts.range?.from || opts.range?.to
    ? `Период: с ${opts.range.from ?? "начала"} по ${opts.range.to ?? "сегодня"} · `
    : "";
  const archive = opts.includeArchived ? "включая выпущенные группы и архив · " : "";
  const rows = overview.groups
    .flatMap((g) =>
      g.students.map((s) => ({
        name: s.name,
        group: g.name,
        year: g.year,
        absences: overview.absences[s.id] ?? 0,
        status:
          s.status === "archived" ? "в архиве" : g.status === "graduated" ? "группа выпущена" : "учится",
      })),
    )
    .filter((r) => (opts.onlyWithAbsences ? r.absences > 0 : true))
    .sort((a, b) => b.absences - a.absences || a.name.localeCompare(b.name));
  const total = rows.reduce((sum, r) => sum + r.absences, 0);

  return {
    sheet: "Студенты",
    title: opts.onlyWithAbsences
      ? "Ведомость пропусков — только студенты с пропусками"
      : "Ведомость пропусков по всем группам",
    subtitle: `${period}${archive}Сформировано ${formattedToday()} · ${opts.actorEmail}`,
    columns: [
      { title: "Студент", width: 36 },
      { title: "Группа", width: 18 },
      { title: "Год набора", width: 12, numeric: true },
      { title: "Статус", width: 16 },
      { title: "Пропусков", width: 12, numeric: true },
    ],
    rows: rows.map((r) => [r.name, r.group, r.year, r.status, r.absences]),
    total: ["Итого", "", "", "", total],
  };
}

/** Все пропуски одного студента: предмет, дата, время, аудитория, преподаватель. */
export async function studentReport(
  studentId: number,
  opts: { actorEmail: string },
  run: Runner = gql,
): Promise<ReportTable> {
  const data = await getStudentAbsences(studentId, run);
  return {
    sheet: "Пропуски",
    title: `Пропуски — ${data.student.name} (${data.student.group.name})`,
    subtitle: `Сформировано ${formattedToday()} · ${opts.actorEmail}`,
    columns: [
      { title: "Дата", width: 14 },
      { title: "Время", width: 14 },
      { title: "Предмет", width: 44 },
      { title: "Аудитория", width: 14 },
      { title: "Преподаватель", width: 34 },
    ],
    rows: data.absences.map((a) => [
      a.date,
      `${a.time_start.slice(0, 5)}–${a.time_end.slice(0, 5)}`,
      a.discipline_name,
      a.room,
      a.teacher_name ?? "—",
    ]),
    total: ["Итого пропусков", "", "", "", String(data.absences.length)],
  };
}

export function buildReport(
  kind: ReportKind,
  input: { groupId?: number | null; onlyWithAbsences?: boolean; studentId?: number; actorEmail: string; range?: AbsencesRange; includeArchived?: boolean },
  run?: Runner,
): Promise<ReportTable> {
  if (kind === "summary") {
    return summaryReport({ groupId: input.groupId, actorEmail: input.actorEmail, range: input.range }, run);
  }
  if (kind === "students") {
    return studentsReport({ onlyWithAbsences: input.onlyWithAbsences, actorEmail: input.actorEmail, range: input.range, includeArchived: input.includeArchived }, run);
  }
  if (!input.studentId || !Number.isFinite(input.studentId)) throw new Error("Студент не выбран");
  return studentReport(input.studentId, { actorEmail: input.actorEmail }, run);
}

/** CSV: BOM + «;» + CRLF — так файл открывается по двойному клику. */
export function renderCsv(table: ReportTable): string {
  const escape = (value: string | number): string => {
    const text = ru(value);
    const safe = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
    return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const lines = [
    escape(table.title),
    escape(table.subtitle),
    "",
    table.columns.map((c) => escape(c.title)).join(";"),
    ...table.rows.map((row) => row.map(escape).join(";")),
  ];
  if (table.total) lines.push(table.total.map(escape).join(";"));
  for (const section of table.appendices ?? []) {
    lines.push(
      "",
      escape(section.title),
      section.columns.map((column) => escape(column.title)).join(";"),
      ...section.rows.map((row) => row.map(escape).join(";")),
    );
    if (section.total) lines.push(section.total.map(escape).join(";"));
  }
  return "﻿" + lines.join("\r\n");
}

/** XLSX: заголовок, шапка, данные, итог; шапка закреплена, ширины заданы. */
export async function renderXlsx(table: ReportTable): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Система учёта посещаемости";
  const ws = wb.addWorksheet(table.sheet, {
    views: [{ state: "frozen", ySplit: 4 }],
  });

  ws.columns = table.columns.map((c) => ({ width: c.width }));
  ws.mergeCells(1, 1, 1, table.columns.length);
  ws.mergeCells(2, 1, 2, table.columns.length);

  const title = ws.getCell(1, 1);
  title.value = table.title;
  title.font = { bold: true, size: 13 };

  const subtitle = ws.getCell(2, 1);
  subtitle.value = table.subtitle;
  subtitle.font = { size: 10, color: { argb: "FF6B7280" } };

  const header = ws.getRow(4);
  table.columns.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.title;
    cell.font = { bold: true };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    cell.border = { bottom: { style: "thin", color: { argb: "FFCBD5E1" } } };
  });

  for (const row of table.rows) {
    const added = ws.addRow(row);
    table.columns.forEach((c, i) => {
      const cell = added.getCell(i + 1);
      if (c.numeric) cell.alignment = { horizontal: "right" };
      cell.border = { bottom: { style: "hair", color: { argb: "FFE2E8F0" } } };
    });
  }

  if (table.total) {
    const totalRow = ws.addRow(table.total);
    totalRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.border = { top: { style: "thin", color: { argb: "FFCBD5E1" } } };
    });
  }

  for (const section of table.appendices ?? []) {
    ws.addRow([]);
    const sectionTitle = ws.addRow([section.title]);
    ws.mergeCells(sectionTitle.number, 1, sectionTitle.number, table.columns.length);
    sectionTitle.font = { bold: true, size: 12 };

    const sectionHeader = ws.addRow(section.columns.map((column) => column.title));
    section.columns.forEach((column, index) => {
      const cell = sectionHeader.getCell(index + 1);
      cell.font = { bold: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
      cell.border = { bottom: { style: "thin", color: { argb: "FFCBD5E1" } } };
      if (column.numeric) cell.alignment = { horizontal: "right" };
    });
    for (const row of section.rows) {
      const added = ws.addRow(row);
      section.columns.forEach((column, index) => {
        const cell = added.getCell(index + 1);
        if (column.numeric) cell.alignment = { horizontal: "right" };
        cell.border = { bottom: { style: "hair", color: { argb: "FFE2E8F0" } } };
      });
    }
    if (section.total) {
      const totalRow = ws.addRow(section.total);
      totalRow.eachCell((cell) => {
        cell.font = { bold: true };
        cell.border = { top: { style: "thin", color: { argb: "FFCBD5E1" } } };
      });
    }
  }

  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}