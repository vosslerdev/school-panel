// Общие типы предпросмотра импорта расписания: используются страницей и её
// карточками, чтобы не дублировать интерфейсы в каждом файле.

export interface ParsedClass {
  date: string;
  time_start: string;
  time_end: string;
  group_name: string;
  discipline_name: string;
  kind: string;
  teacher_name: string;
  room: string;
  subgroup?: string;
  course?: string;
  programme?: string;
  group_status: "exists" | "new";
  group_year: number;
  teacher_status: "matched" | "not_found";
  teacher_db_name?: string;
  discipline_status: "unknown" | "exists" | "new" | "blocked";
  duplicate?: boolean;
  skip_reason?: string;
}

export interface MissingTeacher {
  name: string;
  classes: number;
  /** подсказка логина, остаётся редактируемой */
  suggested_email: string;
}

export interface GroupInfo {
  name: string;
  course: string;
  programme: string;
  subgroups: string[];
}

export interface SplitInfo {
  date: string;
  time_start: string;
  group_name: string;
  variants: {
    subgroup: string;
    discipline_name: string;
    kind: string;
    teacher_name: string;
    room: string;
  }[];
}

export interface SkippedCell {
  date: string;
  group_name: string;
  value: string;
  /** not_lesson — «Кураторский час» и прочие неучебные строки */
  reason: "not_lesson" | "unparsed";
}

export interface PreviewData {
  title: string;
  faculty: string;
  education_form: string;
  years: number[];
  groups: GroupInfo[];
  splits: SplitInfo[];
  total: number;
  duplicates: number;
  skipped_cells: SkippedCell[];
  missing_teachers: MissingTeacher[];
  classes: ParsedClass[];
}

export interface ApplyResult {
  created_classes: number;
  created_disciplines: number;
  created_teachers: number;
  created_groups: number;
  duplicates: number;
  blocked: { date: string; group: string; reason: string }[];
  /** показывается один раз: email + временный пароль новых преподавателей */
  credentials?: { name: string; email: string; password: string }[];
}