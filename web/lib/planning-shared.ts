// Общие для сервера и клиента определения планирования.
// Серверная часть — в lib/planning.ts, она помечена "server-only" и в клиент
// попасть не может; компонент страницы берёт тип отсюда.

/** Пара, запланированная на будущее, — как её видит страница «Планирование». */
export interface PlannedClass {
  id: number;
  date: string;
  /** «09:35» — без секунд, как в форме */
  time_start: string;
  time_end: string;
  room: string;
  discipline: { id: number; name: string; group: { name: string } };
  /** сколько отметок в паре: у такой пары посещаемость уже отмечали */
  marks: number;
}
