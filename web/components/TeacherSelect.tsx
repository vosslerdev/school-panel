"use client";

import { useEffect, useState } from "react";

import { Option } from "@/lib/entities";

/** Селектор преподавателя для администратора на канве дашбордов:
 *  нативный select с микро-надзаголовком — как в «Пропусках» и календаре.
 *  Сначала выбираем, чьи данные открываем, затем работаем от его имени
 *  (teacher_id уходит в каждое действие /api/teacher). */
export function TeacherSelect({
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
      .then((r: { data?: { items: Option[] } }) => {
        if (r.data) setTeachers(r.data.items);
      });
  }, []);

  return (
    <label className="dash-field">
      <span className="dash-kicker">{label}</span>
      <select
        className="dash-select"
        value={value || ""}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        <option value="" disabled>
          Выберите преподавателя
        </option>
        {teachers.map((teacher) => (
          <option key={teacher.id} value={teacher.id}>
            {teacher.label}
          </option>
        ))}
      </select>
    </label>
  );
}
