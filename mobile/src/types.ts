export interface ClassItem {
  id: number;
  date: string;
  time_start: string;
  time_end: string;
  room: string;
  discipline: { id: number; name: string; group: { id: number; name: string } };
}

export interface DisciplineItem {
  id: number;
  name: string;
  group: { id: number; name: string };
}

export interface StudentItem {
  id: number;
  name: string;
}

export interface GridData {
  discipline: { id: number; name: string; group: { id: number; name: string } };
  classes: { id: number; date: string; time_start: string }[];
  students: StudentItem[];
  marks: Record<string, boolean>;
}

export interface GroupsOverview {
  groups: { id: number; name: string; year: number; students: StudentItem[] }[];
  absences: Record<number, number>;
}

export interface TeacherProfile {
  name: string;
  email: string | null;
  department: string | null;
  position: string | null;
  academic_degree: string | null;
  academic_title: string | null;
  phone: string | null;
  office: string | null;
  bio: string | null;
}

export interface AbsencesData {
  student: { id: number; name: string; group: { name: string } };
  absences: {
    class_id: number;
    date: string;
    time_start: string;
    room: string;
    discipline_name: string;
    teacher_name: string | null;
  }[];
}

export function fmtDate(d: string): string {
  return new Date(d + "T00:00:00").toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "short",
    weekday: "short",
  });
}
