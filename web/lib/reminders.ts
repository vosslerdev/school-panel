import "server-only";

import { gql, type Runner } from "@/lib/graphql";

// Напоминания о паре. Фоновых задач в системе нет (нет ни почты, ни
// планировщика), поэтому напоминание — это то, что панель спрашивает у
// сервера и показывает сама: ближайшие занятия сегодня и завтра.
//
// Сервер отдаёт «сырые» дату и время и не решает, что считать близкой парой:
// время начала считает клиент по своим часам (у него и браузер, и рабочий
// стол в одном часовом поясе, а сервер может стоять в другом).

export interface ReminderClass {
  id: number;
  date: string;
  time_start: string;
  time_end: string;
  room: string;
  discipline: { name: string; group: { name: string; students: number } };
  /** сколько отметок уже проставлено и сколько всего студентов в группе */
  marked: number;
  total: number;
}

export interface RemindersData {
  /** занятия от сегодняшнего дня (server today) и далее, по возрастанию даты */
  items: ReminderClass[];
}

async function must<T>(res: { data?: T; errors?: { message: string }[] }): Promise<T> {
  if (res.errors || !res.data) {
    throw new Error(res.errors?.map((e) => e.message).join("; ") ?? "Ошибка запроса");
  }
  return res.data;
}

const REMINDERS_QUERY = `
  query Reminders($t: Int!, $from: date!) {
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
    ) {
      id date time_start time_end room
      discipline {
        name
        group { name students_aggregate { aggregate { count } } }
      }
      statuses { student_id present }
    }
  }`;

/** Ближайшие занятия преподавателя: от сегодняшнего дня вперёд. */
export async function getReminders(
  teacherId: number,
  run: Runner = gql,
): Promise<RemindersData> {
  const today = new Date().toISOString().slice(0, 10);
  const data = await must<{
    items: {
      id: number;
      date: string;
      time_start: string;
      time_end: string;
      room: string;
      discipline: {
        name: string;
        group: { name: string; students_aggregate: { aggregate: { count: number } } };
      };
      statuses: { student_id: number; present: boolean }[];
    }[];
  }>(await run(REMINDERS_QUERY, { t: teacherId, from: today }));

  return {
    items: data.items.map((c) => ({
      id: c.id,
      date: c.date,
      time_start: c.time_start,
      time_end: c.time_end,
      room: c.room,
      discipline: {
        name: c.discipline.name,
        group: {
          name: c.discipline.group.name,
          students: c.discipline.group.students_aggregate.aggregate.count,
        },
      },
      marked: c.statuses.length,
      total: c.discipline.group.students_aggregate.aggregate.count,
    })),
  };
}