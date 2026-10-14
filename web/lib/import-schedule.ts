import "server-only";

import ExcelJS from "exceljs";

// Импорт расписания из Excel-файла деканата (P1: пары расписания).
//
// Формат файла (проверен на «Расписание ФМиИТ_ДФПО 05.10-10.10.xlsx»):
//  - шапка: строка с названием («РАСПИСАНИЕ УЧЕБНЫХ ЗАНЯТИЙ (05.10.2026 - 10.10.2026)»),
//    выше — факультет и форма получения образования;
//  - четыре строки заголовка колонок: КУРС, ОБРАЗОВАТЕЛЬНАЯ ПРОГРАММА,
//    ГРУППА (код вида «26ИСиТ1д») и ПОДГРУППА («26ИСиТ1д_1», «26ИСиТ1д_2»);
//    одна колонка = одна подгруппа, у некоторых групп подгруппа одна;
//  - дальше блоки дней: A — день недели, B — дата («5 октября 2026 г.»),
//    каждая пара занимает три строки: [номер пары + предметы],
//    [время + преподаватели], [время + аудитории];
//  - ячейка предмета: «Название (Лек)», «Название (Лек (off))» — вид занятия
//    может быть вложенным в скобки, поэтому разбираем с балансировкой;
//  - неучебные строки («Кураторский час», «Установочная конференция»)
//    вид занятия не имеют и уходят в skipped с причиной.
//
// Подгруппы: если подгруппы группы ведут разные занятия (свой предмет,
// преподаватель или аудитория), импорт создаёт отдельную пару для каждой
// подгруппы и помечает пару полем `subgroup` + записью в `splits`. Так
// расписание ложится в базу один в один; приложение уже умеет показывать
// несколько параллельных пар одним слотом, а отметка пишется в пару,
// где учится студент.

export interface ParsedClass {
  date: string; // YYYY-MM-DD
  time_start: string; // HH:MM
  time_end: string;
  group_name: string;
  discipline_name: string;
  kind: string; // Лек | Лаб | ПЗ | Лек (off)...
  teacher_name: string;
  room: string;
  /** подгруппа, если пара отдельная для своей подгруппы (иначе пусто) */
  subgroup?: string;
  /** «1 курс» из шапки */
  course?: string;
  /** образовательная программа из шапки */
  programme?: string;
}

export interface GroupInfo {
  name: string;
  course: string;
  programme: string;
  subgroups: string[];
}

export interface ParseSplit {
  date: string;
  time_start: string;
  group_name: string;
  /** варианты занятий по подгруппам */
  variants: {
    subgroup: string;
    discipline_name: string;
    kind: string;
    teacher_name: string;
    room: string;
  }[];
}

export interface ParseSkipped {
  date: string;
  group_name: string;
  value: string;
  /** not_lesson — «Кураторский час» и прочие неучебные строки;
   *  unparsed — не удалось выделить вид занятия в скобках */
  reason: "not_lesson" | "unparsed";
}

export interface ParseResult {
  title: string;
  faculty: string;
  education_form: string;
  /** годы из заголовка: «05.10.2026 - 10.10.2026» → [2026, 2026] */
  years: number[];
  groups: GroupInfo[];
  classes: ParsedClass[];
  splits: ParseSplit[];
  skipped: ParseSkipped[];
}

/** «Название (Лек)» и «Название (Лек (off))»: вид занятия с вложенными скобками. */
const KIND_RE = /^(.+?)\s*\(((?:[^()]|\([^()]*\))*)\)\s*$/;
const ROOM_RE = /^(?:ауд\.?\s*)?(.+)$/i;
const SUBGROUP_RE = /^(.*)_(\d+)$/;

const MONTHS: Record<string, number> = {
  января: 1, февраля: 2, марта: 3, апреля: 4, мая: 5, июня: 6,
  июля: 7, августа: 8, сентября: 9, октября: 10, ноября: 11, декабря: 12,
};

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    const p = (n: number) => String(n).padStart(2, "0");
    return `${value.getFullYear()}-${p(value.getMonth() + 1)}-${p(value.getDate())}`;
  }
  if (typeof value === "object") {
    const v = value as unknown as Record<string, unknown>;
    if (Array.isArray(v.richText)) {
      return (v.richText as { text: string }[]).map((t) => t.text).join("").trim();
    }
    if (typeof v.text === "string") return v.text.trim();
    if (v.result !== undefined && v.result !== null) return String(v.result).trim();
    return "";
  }
  return String(value).trim();
}

/** Текст ячейки с учётом объединений: у объединённой берётся значение мастера. */
function cellAt(ws: ExcelJS.Worksheet, row: number, col: number): string {
  const cell = ws.getRow(row).getCell(col);
  const master = cell.master;
  return cellText((master ? master.value : cell.value) as ExcelJS.CellValue);
}

function parseRuDate(text: string): string | null {
  const m = text.match(/(\d{1,2})\s+([а-яё]+)\s+(\d{4})\s*г?\.?/i);
  if (!m) return null;
  const month = MONTHS[m[2].toLowerCase()];
  if (!month) return null;
  return `${m[3]}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

function parseTimePair(text: string): { start: string; end: string } | null {
  const m = text.match(/\(?(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})\)?/);
  if (!m) return null;
  return { start: m[1].padStart(5, "0"), end: m[2].padStart(5, "0") };
}

/** Годы из заголовка «(05.10.2026 - 10.10.2026)» — для групп без кода года. */
function parseYears(title: string): number[] {
  const years = [...title.matchAll(/\b(20\d{2})\b/g)].map((m) => Number(m[1]));
  return [...new Set(years)];
}

function splitSubject(raw: string): { name: string; kind: string } | null {
  const m = raw.match(KIND_RE);
  if (!m) return null;
  const name = m[1].trim();
  const kind = m[2].trim();
  if (!name || !kind) return null;
  return { name, kind };
}

/** Колонка = подгруппа; собираем шапку и карту «группа → колонки». */
function readHeader(ws: ExcelJS.Worksheet): {
  subgroupRow: number;
  columns: { col: number; group: string; subgroup: string; course: string; programme: string }[];
} | null {
  const limit = Math.min(ws.rowCount, 40);
  for (let r = 1; r <= limit; r++) {
    const found: { col: number; subgroup: string }[] = [];
    for (let c = 4; c <= ws.columnCount; c++) {
      const value = cellAt(ws, r, c);
      if (value && SUBGROUP_RE.test(value)) found.push({ col: c, subgroup: value });
    }
    if (found.length < 2) continue;

    const columns = found
      .map(({ col, subgroup }) => {
        const group = cellAt(ws, r - 1, col) || subgroup.replace(SUBGROUP_RE, "$1");
        return {
          col,
          group,
          subgroup,
          course: cellAt(ws, r - 3, col),
          programme: cellAt(ws, r - 2, col),
        };
      })
      .filter((c) => c.group.trim().length > 0);
    if (columns.length > 0) return { subgroupRow: r, columns };
  }
  return null;
}

export async function parseScheduleWorkbook(data: ArrayBuffer): Promise<ParseResult> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error("В файле нет листов");

  // Заголовок: первая строка с «РАСПИСАНИЕ», выше — факультет и форма обучения.
  let title = "";
  let faculty = "";
  let educationForm = "";
  for (let r = 1; r <= Math.min(ws.rowCount, 20); r++) {
    const first = cellAt(ws, r, 1);
    if (!first) continue;
    if (/факультет/i.test(first) && !faculty) faculty = first.replace(/^Факультет:\s*/i, "");
    else if (/форма получения/i.test(first) && !educationForm) educationForm = first;
    else if (/РАСПИСАНИЕ/i.test(first) && !title) title = first;
  }

  const header = readHeader(ws);
  if (!header) {
    throw new Error("Не найдена шапка с подгруппами (строки вида «26ИСиТ1д_1»)");
  }
  const { subgroupRow, columns } = header;

  // Группы: код, курс, программа, подгруппы.
  const groupMap = new Map<string, GroupInfo>();
  for (const col of columns) {
    const info = groupMap.get(col.group) ?? {
      name: col.group,
      course: col.course,
      programme: col.programme,
      subgroups: [],
    };
    info.subgroups.push(col.subgroup);
    groupMap.set(col.group, info);
  }

  const classes: ParsedClass[] = [];
  const splits: ParseSplit[] = [];
  const skipped: ParseSkipped[] = [];

  let currentDate: string | null = null;
  let currentPair: {
    time: { start: string; end: string } | null;
    subjects: string[];
    teachers: string[];
    rooms: string[];
  } | null = null;

  const buildClasses = () => {
    const pair = currentPair;
    currentPair = null;
    if (!pair || !currentDate || !pair.time) return;

    // Подгруппы одной группы: собираем варианты занятия.
    const byGroup = new Map<string, { col: number; subgroup: string }[]>();
    for (const c of columns) {
      const list = byGroup.get(c.group) ?? [];
      list.push(c);
      byGroup.set(c.group, list);
    }

    for (const [group, cols] of byGroup) {
      const variants = new Map<
        string,
        { subgroups: string[]; subject: string; teacher: string; room: string }
      >();
      for (const c of cols) {
        const subject = pair.subjects[c.col - 4]?.trim();
        if (!subject) continue;
        const teacher = pair.teachers[c.col - 4]?.trim() ?? "";
        const roomRaw = pair.rooms[c.col - 4]?.trim() ?? "";
        const rm = ROOM_RE.exec(roomRaw);
        const room = rm ? rm[1].trim() : "";
        const key = [subject, teacher, room].map((s) => s.replace(/\s+/g, " ").toLowerCase()).join("|");
        const found = variants.get(key);
        if (found) found.subgroups.push(c.subgroup);
        else variants.set(key, { subgroups: [c.subgroup], subject, teacher, room });
      }
      if (variants.size === 0) continue;

      const meta = groupMap.get(group);
      const course = meta?.course || undefined;
      const programme = meta?.programme || undefined;

      const build = (variant: { subgroups: string[]; subject: string; teacher: string; room: string }) => {
        const parsed = splitSubject(variant.subject);
        if (!parsed) {
          skipped.push({
            date: currentDate as string,
            group_name: group,
            value: variant.subject,
            // нет скобок с видом занятия — не учебная строка
            // («Кураторский час», «Установочная конференция»)
            reason: /\(.+\)/.test(variant.subject) ? "unparsed" : "not_lesson",
          });
          return null;
        }
        return {
          date: currentDate as string,
          time_start: pair.time!.start,
          time_end: pair.time!.end,
          group_name: group,
          discipline_name: parsed.name,
          kind: parsed.kind,
          teacher_name: variant.teacher,
          room: variant.room,
          course,
          programme,
          subgroup: undefined as string | undefined,
        } satisfies ParsedClass;
      };

      if (variants.size === 1) {
        // Подгруппы идут вместе — одна общая пара (аудитория может отличаться,
        // тогда это уже разные варианты и попадёт во вторую ветку).
        const only = [...variants.values()][0];
        const item = build(only);
        if (item) classes.push(item);
        continue;
      }

      // Подгруппы разошлись — отдельная пара на каждую подгруппу.
      const splitVariants: ParseSplit["variants"] = [];
      for (const variant of variants.values()) {
        const item = build(variant);
        if (!item) continue;
        item.subgroup = variant.subgroups.join(", ");
        classes.push(item);
        splitVariants.push({
          subgroup: item.subgroup,
          discipline_name: item.discipline_name,
          kind: item.kind,
          teacher_name: item.teacher_name,
          room: item.room,
        });
      }
      if (splitVariants.length > 1) {
        splits.push({
          date: currentDate as string,
          time_start: pair.time.start,
          group_name: group,
          variants: splitVariants,
        });
      }
    }
  };

  for (let r = subgroupRow + 1; r <= ws.rowCount; r++) {
    const dateText = cellAt(ws, r, 2);
    const c3 = cellAt(ws, r, 3);

    const parsedDate = parseRuDate(dateText);
    if (parsedDate && parsedDate !== currentDate) {
      buildClasses();
      currentDate = parsedDate;
    }
    if (!currentDate) continue;

    // Номер пары открывает блок из трёх строк.
    if (/^\d+$/.test(c3)) {
      buildClasses();
      const subjects: string[] = [];
      for (let c = 4; c <= ws.columnCount; c++) subjects.push(cellAt(ws, r, c));
      currentPair = { time: null, subjects, teachers: [], rooms: [] };
      continue;
    }

    const time = parseTimePair(c3);
    if (!time || !currentPair) continue;

    const cells: string[] = [];
    for (let c = 4; c <= ws.columnCount; c++) cells.push(cellAt(ws, r, c));
    if (!currentPair.time) {
      currentPair.time = time;
      currentPair.teachers = cells;
    } else {
      currentPair.rooms = cells;
      buildClasses();
    }
  }
  buildClasses();

  return {
    title,
    faculty,
    education_form: educationForm,
    years: parseYears(title),
    groups: [...groupMap.values()],
    classes,
    splits,
    skipped,
  };
}