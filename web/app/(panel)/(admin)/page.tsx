import { AttendanceOvioDashboard } from "@/components/AttendanceOvioDashboard";
import { CurrentDateTime } from "@/components/CurrentDateTime";
import {
  buildAttendanceDashboard,
  type AttendanceClassRow,
  type AttendanceDashboardRow,
} from "@/lib/attendance-dashboard";
import { gql } from "@/lib/graphql";
import { getReleases } from "@/lib/releases";

export const dynamic = "force-dynamic";

interface DashboardData {
  attendance: { present: boolean; student_id: number; class_id: number; class: { date: string } }[];
  classes: {
    id: number;
    date: string;
    teacher: { id: number; name: string } | null;
    discipline: { name: string; teacher: { id: number; name: string } | null };
  }[];
}

export default async function Dashboard() {
  const from = new Date(Date.now() - 364 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const res = await gql<DashboardData>(
    `query AttendanceDashboard($from: date!) {
      attendance: status(where: { class: { date: { _gte: $from } } }) {
        present
        student_id
        class_id
        class { date }
      }
      classes: class(where: { date: { _gte: $from } }) {
        id
        date
        teacher { id name }
        discipline { name teacher { id name } }
      }
    }`,
    { from },
  );

  const attendance: AttendanceDashboardRow[] = (res.data?.attendance ?? []).map((item) => ({
    classId: item.class_id,
    studentId: item.student_id,
    date: item.class.date,
    present: item.present,
  }));
  const classes: AttendanceClassRow[] = (res.data?.classes ?? []).map((item) => {
    const teacher = item.teacher ?? item.discipline.teacher;
    return {
      id: item.id,
      date: item.date,
      teacherId: teacher?.id,
      teacherName: teacher?.name,
      subjectName: item.discipline.name,
    };
  });
  const data = buildAttendanceDashboard(attendance, classes, "teacher");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Обзор</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Занятия и посещаемость по всем преподавателям и группам за последний год.
          </p>
        </div>
        <CurrentDateTime />
      </div>

      {res.errors && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {res.errors.map((e) => e.message).join("; ")}
        </div>
      )}

      <AttendanceOvioDashboard data={data} rankingLabel="Преподаватели" releases={getReleases()} />
    </div>
  );
}
