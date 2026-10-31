import type { BundleVersion } from "@/components/ovio/bundle-size/bundle-size";
import type { DownloadWeek } from "@/components/ovio/npm-downloads/npm-downloads";
import type { Contributor } from "@/components/ovio/top-contributors/top-contributors";
import type { StarHistoryPoint } from "@/components/ovio/star-history/star-history";
import type { ContributionDay } from "@/components/ovio/contribution-graph/contribution-graph";

export interface AttendanceDashboardRow {
  classId: number;
  studentId: number;
  date: string;
  present: boolean;
}

export interface AttendanceClassRow {
  id: number;
  date: string;
  teacherId?: number | null;
  teacherName?: string;
  subjectName?: string;
}

export interface AttendanceDashboardData {
  endDate: string;
  teacherCount: number;
  classCount: number;
  absenceCount: number;
  months: BundleVersion[];
  weeks: DownloadWeek[];
  contributors: Contributor[];
  history: StarHistoryPoint[];
  days: ContributionDay[];
}

const MONTHS_SHORT = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const DAY_MS = 24 * 60 * 60 * 1000;

function isoDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

function utcDay(date: Date) {
  return new Date(`${isoDay(date)}T00:00:00.000Z`);
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * DAY_MS);
}

function cumulativeHistory(days: ContributionDay[], start: string, end: string): StarHistoryPoint[] {
  const history: StarHistoryPoint[] = [{ date: start, stars: 0 }];
  let cumulative = 0;
  for (const day of days) {
    cumulative += day.count;
    history.push({ date: day.date, stars: cumulative });
  }
  if (history.at(-1)?.date !== end) history.push({ date: end, stars: cumulative });
  return history;
}

export function buildAttendanceDashboard(
  attendance: AttendanceDashboardRow[],
  classes: AttendanceClassRow[],
  ranking: "teacher" | "subject",
  now = new Date(),
): AttendanceDashboardData {
  const today = utcDay(now);
  const endDate = isoDay(today);
  const start = isoDay(addDays(today, -364));
  const yearClasses = classes.filter((row) => row.date >= start && row.date <= endDate);
  const yearAttendance = attendance.filter((row) => row.date >= start && row.date <= endDate);
  const absences = yearAttendance.filter((row) => !row.present);

  const months: BundleVersion[] = [];
  for (let offset = 0; offset < 6; offset++) {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - offset, 1));
    const key = isoDay(date).slice(0, 7);
    const monthAttendance = yearAttendance.filter((row) => row.date.startsWith(key));
    const absent = monthAttendance.filter((row) => !row.present).length;
    months.push({
      version: `${MONTHS_SHORT[date.getUTCMonth()]} ${String(date.getUTCFullYear() % 100).padStart(2, "0")}`,
      raw: yearClasses.filter((row) => row.date.startsWith(key)).length,
      gzip: monthAttendance.length - absent,
      brotli: absent,
    });
  }

  const mondayOffset = (today.getUTCDay() + 6) % 7;
  const currentMonday = addDays(today, -mondayOffset);
  const weeks: DownloadWeek[] = [];
  for (let offset = 11; offset >= 0; offset--) {
    const weekStart = addDays(currentMonday, -offset * 7);
    const weekEnd = addDays(weekStart, 6);
    const startKey = isoDay(weekStart);
    const endKey = isoDay(weekEnd);
    weeks.push({
      week: startKey,
      downloads: yearClasses.filter((row) => row.date >= startKey && row.date <= endKey).length,
    });
  }

  const cutoff30 = isoDay(addDays(today, -29));
  const cutoff90 = isoDay(addDays(today, -89));
  const ranked = new Map<string, { name: string; all: number; "30d": number; "90d": number }>();
  for (const row of yearClasses) {
    const name = ranking === "teacher" ? row.teacherName || "Без преподавателя" : row.subjectName || "Без предмета";
    const key = ranking === "teacher" ? String(row.teacherId ?? name) : name;
    const item = ranked.get(key) ?? { name, all: 0, "30d": 0, "90d": 0 };
    item.all += 1;
    if (row.date >= cutoff30) item["30d"] += 1;
    if (row.date >= cutoff90) item["90d"] += 1;
    ranked.set(key, item);
  }
  const contributors: Contributor[] = [...ranked.entries()].map(([key, item]) => ({
    login: key,
    name: item.name,
    commits: item.all,
    byPeriod: { "30d": item["30d"], "90d": item["90d"], all: item.all },
  }));

  const classesByDay = new Map<string, number>();
  for (const row of yearClasses) classesByDay.set(row.date, (classesByDay.get(row.date) ?? 0) + 1);
  const classDays = [...classesByDay.entries()]
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const teacherKeys = new Set(yearClasses.map((row) => row.teacherId ?? row.teacherName).filter(Boolean));
  return {
    endDate,
    teacherCount: teacherKeys.size,
    classCount: yearClasses.length,
    absenceCount: absences.length,
    months,
    weeks,
    contributors,
    history: cumulativeHistory(classDays, start, endDate),
    days: classDays,
  };
}
