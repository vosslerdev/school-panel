import { toActivityEvents } from "@/components/ActivityFeed";
import { AttendanceOvioDashboard } from "@/components/AttendanceOvioDashboard";
import { DashboardHeader } from "@/components/DashboardHeader";
import {
  buildAttendanceDashboard,
  type AttendanceClassRow,
  type AttendanceDashboardRow,
} from "@/lib/attendance-dashboard";
import { getDashboardActivity } from "@/lib/audit";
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
  const [res, activityItems] = await Promise.all([
    gql<DashboardData>(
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
    ),
    getDashboardActivity({ limit: 30 }),
  ]);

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

  const releases = getReleases();

  return (
    <div className="dash">
      <DashboardHeader
        title="Обзор"
        subtitle="Занятия и посещаемость по всем преподавателям и группам за последний год"
        rev={releases[0]?.version}
      />

      {res.errors && (
        <div className="border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {res.errors.map((e) => e.message).join("; ")}
        </div>
      )}

      <AttendanceOvioDashboard
        data={data}
        rankingLabel="Преподаватели"
        releases={releases}
        activity={toActivityEvents(activityItems)}
      />
    </div>
  );
}
