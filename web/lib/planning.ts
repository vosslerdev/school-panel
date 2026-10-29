import "server-only";

import { gql, Runner } from "@/lib/graphql";
import type { PlannedClass } from "@/lib/planning-shared";

export type { PlannedClass };

// Страница «Планирование» — заметки преподавателя о парах, которые нужно
// добавить в календарь. Расписание здесь не угадывается: человек пишет
// «предмет · группа, дата, время, аудитория», сервер создаёт пару (тот же
// `class_create`, что и в календаре), и она сразу появляется в расписании.
// Страница показывает, что запланировано на будущее, и позволяет убрать
// лишнее — пока по паре не проставлены отметки посещаемости.

/** Сколько будущих пар отдаём за раз: страница показывает список, а не отчёт. */
export const PLAN_LIST_LIMIT = 300;

async function must<T>(res: { data?: T; errors?: { message: string }[] }): Promise<T> {
  if (res.errors || !res.data) {
    throw new Error(res.errors?.map((e) => e.message).join("; ") ?? "Ошибка запроса");
  }
  return res.data;
}

/** Время из БД приходит как «09:00:00», в списке и форме — «09:00». */
function normTime(value: string): string {
  return value.slice(0, 5);
}

interface ClassRow {
  id: number;
  date: string;
  time_start: string;
  time_end: string;
  room: string;
  discipline: { id: number; name: string; group: { name: string } };
  statuses: unknown[];
}

const PLAN_QUERY = `
  query Plan($t: Int!, $from: date!) {
    items: class(
      where: { _and: [
        { date: { _gte: $from } },
        { _or: [
          { teacher_id: { _eq: $t } },
          { _and: [
            { teacher_id: { _is_null: true } },
            { discipline: { _or: [
              { teacher_id: { _eq: $t } },
              { teacher_assignments: { teacher_id: { _eq: $t } } }
            ] } }
          ] }
        ] }
      ] }
      order_by: { date: asc, time_start: asc }
      limit: ${PLAN_LIST_LIMIT}
    ) {
      id date time_start time_end room
      discipline { id name group { name } }
      statuses { student_id }
    }
  }`;

/** Что преподаватель запланировал на будущее (сегодняшний день и дальше). */
export async function listPlannedClasses(
  teacherId: number,
  from: string,
  run: Runner = gql,
): Promise<PlannedClass[]> {
  const data = await must<{ items: ClassRow[] }>(await run(PLAN_QUERY, { t: teacherId, from }));
  return data.items.map((c) => ({
    id: c.id,
    date: c.date,
    time_start: normTime(c.time_start),
    time_end: normTime(c.time_end),
    room: c.room,
    discipline: c.discipline,
    marks: c.statuses.length,
  }));
}

/**
 * Убирает запланированную пару. Только свою (иначе можно было бы снести чужую
 * пару по её id) и только пока по ней не отмечали посещаемость: вместе с парой
 * пропали бы отметки, а они — данные журнала.
 */
export async function deletePlannedClass(
  teacherId: number,
  classId: number,
  run: Runner = gql,
): Promise<void> {
  const found = await run<{
    row: {
      id: number;
      teacher_id: number | null;
      discipline: { teacher_id: number; teacher_assignments: { teacher_id: number }[] };
      statuses: unknown[];
    } | null;
  }>(
    `query PlanOne($id: Int!) {
  row: class_by_pk(id: $id) {
    id teacher_id
    discipline { teacher_id teacher_assignments { teacher_id } }
    statuses { student_id }
  }
}`,
    { id: classId },
  );
  if (found.errors || !found.data?.row) throw new Error("Пара не найдена");
  const row = found.data.row;
  const own = row.teacher_id === teacherId || (row.teacher_id === null && (
    row.discipline.teacher_id === teacherId ||
    row.discipline.teacher_assignments.some((a) => a.teacher_id === teacherId)
  ));
  if (!own) {
    throw new Error("Пара принадлежит другому преподавателю");
  }
  if (row.statuses.length > 0) {
    throw new Error("По паре есть отметки посещаемости — удалить её нельзя");
  }

  const del = await run<{ delete_class_by_pk: { id: number } | null }>(
    `mutation PlanDelete($id: Int!) { delete_class_by_pk(id: $id) { id } }`,
    { id: classId },
  );
  if (del.errors || !del.data?.delete_class_by_pk) {
    throw new Error(del.errors?.map((e) => e.message).join("; ") ?? "Не удалось удалить пару");
  }
}
