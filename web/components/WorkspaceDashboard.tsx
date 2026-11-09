"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

import type { Release } from "@/components/ovio/changelog/changelog";
import type { TimelineEvent } from "@/components/ovio/timeline/timeline";
import { DashboardHeader } from "@/components/DashboardHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import {
  buildAttendanceDashboard,
  type AttendanceClassRow,
  type AttendanceDashboardData,
  type AttendanceDashboardRow,
} from "@/lib/attendance-dashboard";
import type { Option } from "@/lib/entities";

const AttendanceOvioDashboard = dynamic(
  () => import("@/components/AttendanceOvioDashboard").then((module) => module.AttendanceOvioDashboard),
  { ssr: false, loading: () => <DashboardSkeleton /> },
);

function DashboardSkeleton() {
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <Skeleton className="h-72 rounded-xl" />
      <Skeleton className="h-72 rounded-xl lg:col-span-2" />
    </div>
  );
}

interface ApiResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

async function tapi<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch("/api/teacher", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export function WorkspaceDashboard({
  teacherId: ownId,
  canPick = false,
  releases,
  activity,
}: {
  teacherId: number;
  canPick?: boolean;
  releases: Release[];
  activity?: TimelineEvent[];
}) {
  const [teacherId, setTeacherId] = useState(ownId ? String(ownId) : "");
  const [teachers, setTeachers] = useState<Option[]>([]);
  const [data, setData] = useState<AttendanceDashboardData | null>(null);

  useEffect(() => {
    if (!canPick) return;
    void fetch("/api/entities/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "options", ref: "teacher" }),
    })
      .then((r) => r.json())
      .then((r) => {
        if (r.data) setTeachers(r.data.items);
      });
  }, [canPick]);

  const load = useCallback(() => {
    if (!teacherId) return;
    setData(null);
    void tapi<{ attendance: AttendanceDashboardRow[]; classesYear: AttendanceClassRow[] }>({ action: "dashboard", teacher_id: Number(teacherId) }).then((r) => {
      if (r.errors) toast({ message: r.errors.map((e) => e.message).join("; "), state: "error" });
      else if (r.data) setData(buildAttendanceDashboard(r.data.attendance, r.data.classesYear, "subject"));
    });
  }, [teacherId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="dash">
      <DashboardHeader
        title="Дашборд"
        subtitle="Посещаемость по вашим предметам за последний год"
        rev={releases[0]?.version}
      >
        <Button type="button" variant="outline" size="sm" onClick={load}>
          <RefreshCw /> Обновить
        </Button>
      </DashboardHeader>

      {canPick && (
        <Card>
          <CardContent className="flex flex-wrap items-end gap-3">
            <div className="grid min-w-72 gap-1.5">
              <Label>Преподаватель</Label>
              <Select value={teacherId || undefined} onValueChange={setTeacherId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={teachers.length ? "— выберите —" : "нет преподавателей"} />
                </SelectTrigger>
                <SelectContent>
                  {teachers.map((teacher) => (
                    <SelectItem key={teacher.id} value={String(teacher.id)}>
                      {teacher.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {!teacherId && <p className="text-sm text-muted-foreground">Выберите преподавателя, чтобы увидеть метрики.</p>}

      {teacherId && data === null && <DashboardSkeleton />}

      {teacherId && data !== null && (
        <AttendanceOvioDashboard data={data} rankingLabel="Предметы" releases={releases} activity={activity} />
      )}
    </div>
  );
}
