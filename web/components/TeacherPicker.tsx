"use client";

import { useEffect, useState } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Option } from "@/lib/entities";

// Селектор преподавателя для администратора: сначала выбираем, чей кабинет
// открываем, затем работаем с его данными (расписание, предметы, отметки).
// Нужно для разбора тикетов: администратор видит и правит то же, что и
// преподаватель, от его имени (teacher_id уходит в каждое действие /api/teacher).

export function TeacherPicker({
  value,
  onChange,
  label = "Преподаватель",
}: {
  value: number;
  onChange: (id: number) => void;
  label?: string;
}) {
  const [teachers, setTeachers] = useState<Option[]>([]);

  useEffect(() => {
    void fetch("/api/entities/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "options", ref: "teacher" }),
    })
      .then((r) => r.json())
      .then((r: { data?: { items: Option[] }; errors?: { message: string }[] }) => {
        if (r.data) setTeachers(r.data.items);
      });
  }, []);

  return (
    <Card className="rounded-2xl border-border/70">
      <CardContent className="flex flex-wrap items-end gap-3 p-5">
        <div className="grid min-w-72 gap-1.5">
          <Label>{label}</Label>
          <Select value={value ? String(value) : undefined} onValueChange={(v) => onChange(Number(v))}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder={teachers.length ? "— выберите —" : "нет преподавателей"} />
            </SelectTrigger>
            <SelectContent>
              {teachers.map((t) => (
                <SelectItem key={t.id} value={String(t.id)}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}
