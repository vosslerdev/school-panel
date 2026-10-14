// Чистые функции импорта расписания: сопоставление преподавателей, подсказки
// почт и год академической группы. Без БД и без server-only — их удобно
// проверять тестами и переиспользовать в предпросмотре и в импорте.

/** Нормализация для сравнения: регистр, лишние пробелы. */
export const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Время к виду Postgres `HH:MM:SS`.
 * В файле деканата время «08:30», из базы приходит «08:30:00» — без
 * приведения к одному виду ключ сопоставления не совпадает и повторный
 * импорт того же файла создаёт дубли пар.
 */
export function normTime(value: string): string {
  const m = value.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return value.trim();
  const [, hh, mm, ss = "00"] = m;
  return `${hh.padStart(2, "0")}:${mm}:${ss}`;
}

/** «Молодечкин Н. А.» ↔ «Молодечкин Николай Александрович» */
export function teacherMatches(excelName: string, dbName: string): boolean {
  const e = norm(excelName).split(" ").filter(Boolean);
  const d = norm(dbName).split(" ").filter(Boolean);
  if (e.length < 2 || d.length < 2) return false;
  if (e[0] !== d[0]) return false;
  const eInit = e.slice(1).map((t) => t[0]);
  const dInit = d.slice(1).map((t) => t[0]);
  return eInit.every((ch, i) => dInit[i] === ch);
}

const TRANSLIT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z",
  и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh",
  щ: "shch", ы: "y", э: "e", ю: "yu", я: "ya",
};

/**
 * Латинская подсказка логина: «Молодечкин Н. А.» → n.molodechkin.
 * Только инициалы и фамилия как в файле — ни имени, ни рода не придумываем.
 */
export function suggestLogin(name: string): string {
  const [surname = "", ...initials] = name.split(/\s+/).filter(Boolean);
  const translit = (s: string) =>
    s
      .toLowerCase()
      .replace(/[ъь]/g, "")
      .replace(/[а-яё]/g, (ch) => TRANSLIT[ch] ?? ch)
      .replace(/[^a-z0-9]/g, "");
  const parts = [translit(initials[0] ?? "")].concat(translit(surname) ? [translit(surname)] : []);
  return parts.filter(Boolean).join(".");
}

/** Подсказки почт для списка имён: уникальные среди занятых и между собой. */
export function suggestEmails(names: string[], takenEmails: Set<string>): Map<string, string> {
  const takenLogins = new Set([...takenEmails].map((e) => e.split("@")[0]));
  const out = new Map<string, string>();
  for (const name of names) {
    const base = suggestLogin(name);
    if (!base) continue;
    let login = base;
    for (let n = 2; takenLogins.has(login); n++) login = `${base}${n}`;
    takenLogins.add(login);
    out.set(norm(name), `${login}@vsu.by`);
  }
  return out;
}

/**
 * Год академической группы: из кода группы («26ИСиТ1д» → 2026), иначе — по
 * курсу из шапки файла и годам заголовка («1 курс» + 2026 → 2026).
 */
export function guessYear(
  groupName: string,
  course: string | undefined,
  years: number[],
): number {
  const fromCode = parseInt(groupName, 10);
  if (fromCode >= 0 && String(fromCode).length === 2) return 2000 + fromCode;
  const parsed = Number(/(\d+)\s*курс/i.exec(course ?? "")?.[1] ?? NaN);
  const base = years[0] ?? new Date().getFullYear();
  return parsed >= 1 ? base - (parsed - 1) : base;
}