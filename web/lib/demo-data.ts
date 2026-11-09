import "server-only";

import {
  parse,
  valueFromASTUntyped,
  type FieldNode,
  type OperationDefinitionNode,
  type SelectionSetNode,
} from "graphql";

import type { GqlResult } from "@/lib/graphql";

type DemoRow = Record<string, unknown>;
type DemoDatabase = Record<string, DemoRow[]>;
type Variables = Record<string, unknown> | undefined;

const globalStore = globalThis as unknown as { __nmDemoDatabase?: DemoDatabase };

function database(): DemoDatabase {
  globalStore.__nmDemoDatabase ??= createDemoDatabase();
  return globalStore.__nmDemoDatabase;
}

function dateAt(offset: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function timeAt(minutesAgo: number): string {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString();
}

function createDemoDatabase(): DemoDatabase {
  const teachers = [
    [1, "Анна Соколова", "Доцент", "Кандидат физико-математических наук", "Доцент", "+375 29 555-14-20", "312"],
    [2, "Дмитрий Ковалёв", "Старший преподаватель", "", "", "+375 33 214-60-18", "308"],
    [3, "Мария Лебедева", "Доцент", "Кандидат технических наук", "Доцент", "+375 44 781-30-06", "215"],
    [4, "Игорь Новик", "Профессор", "Доктор физико-математических наук", "Профессор", "+375 29 631-48-52", "401"],
    [5, "Елена Мороз", "Ассистент", "", "", "+375 25 937-11-40", "210"],
    [6, "Павел Жуков", "Старший преподаватель", "Кандидат технических наук", "", "+375 29 844-21-75", "306"],
    [7, "Наталья Клименко", "Доцент", "Кандидат педагогических наук", "Доцент", "+375 33 625-40-91", "118"],
    [8, "Алексей Савицкий", "Ассистент", "", "", "+375 44 552-73-16", "224"],
  ].map(([id, name, position, degree, title, phone, office]) => ({
    id: Number(id),
    name: String(name),
    position: String(position),
    academic_degree: String(degree),
    academic_title: String(title),
    phone: String(phone),
    office: String(office),
    department_id: Number(id) <= 3 ? 1 : Number(id) <= 6 ? 2 : 3,
    superior_id: Number(id) === 1 ? null : 1,
    avatar: Number(id) === 2 ? "/demo/teacher-2.png" : null,
    bio: Number(id) === 2
      ? "Веду базы данных, операционные системы и веб-технологии. Куратор группы ИТ-32."
      : Number(id) === 1
        ? "Преподаю алгоритмы и дискретную математику. Веду научный кружок по анализу данных."
        : "Преподаватель факультета математики и информационных технологий.",
    gift_prefs: "Книги, чай и билеты на интересные лекции.",
  }));

  const users: DemoRow[] = teachers.map((teacher) => ({
    id: teacher.id,
    email: teacher.id === 1 ? "demo@vsu.by" : `teacher${teacher.id}@vsu.by`,
    role: teacher.id === 1 ? "ADMIN" : "TEACHER",
    name: teacher.id === 1 ? teacher.name : null,
    avatar: teacher.avatar,
    bio: teacher.bio,
    gift_prefs: teacher.gift_prefs,
    deanery_id: null,
    password_hash: "demo",
    password_temporary: false,
  }));
  users.push(
    {
      id: 20,
      email: "dean@vsu.by",
      role: "DEAN_ADMIN",
      name: "Ольга Васильева",
      avatar: null,
      bio: "Администратор деканата ФМиИТ.",
      gift_prefs: null,
      deanery_id: 1,
      password_hash: "demo",
      password_temporary: false,
    },
    {
      id: 21,
      email: "admin@vsu.by",
      role: "ADMIN",
      name: "Сергей Орлов",
      avatar: null,
      bio: "Администратор учебной части.",
      gift_prefs: null,
      deanery_id: null,
      password_hash: "demo",
      password_temporary: false,
    },
  );

  const groups = [
    { id: 1, name: "ИТ-31", year: 2023, deanery_id: 1, curator_id: 1, status: "active" },
    { id: 2, name: "ИТ-32", year: 2023, deanery_id: 1, curator_id: 2, status: "active" },
    { id: 3, name: "ПИ-21", year: 2024, deanery_id: 1, curator_id: 1, status: "active" },
    { id: 4, name: "М-11", year: 2021, deanery_id: 2, curator_id: 4, status: "graduated" },
    { id: 5, name: "ИС-11", year: 2025, deanery_id: 1, curator_id: 2, status: "active" },
    { id: 6, name: "ПИ-12", year: 2025, deanery_id: 1, curator_id: 3, status: "active" },
  ];
  const studentNames = [
    "Артём Белов", "Виктория Громова", "Матвей Егоров", "Дарья Климович",
    "Никита Лазарев", "Алина Макарова", "Роман Орехов", "Софья Романова",
    "Илья Воронов", "Екатерина Зайцева", "Максим Крылов", "Полина Смирнова",
    "Глеб Фролов", "Вероника Цветкова", "Андрей Шевчук", "Милана Яковлева",
    "Даниил Алексеев", "Ксения Бондарь", "Тимофей Власов", "Анастасия Гусева",
    "Ярослав Денисов", "Ева Журавлёва", "Марк Захаров", "Кира Лебедева",
    "Лев Михайлов", "Ульяна Павлова", "Фёдор Савельев", "Василиса Титова",
    "Александр Баранов", "Снежана Волкова", "Константин Горбунов", "Лидия Дмитриева",
    "Станислав Ефимов", "Маргарита Зайцева", "Владимир Ильин", "Татьяна Козлова",
    "Григорий Лебедев", "Алёна Миронова", "Виктор Назаров", "Елизавета Осипова",
    "Михаил Петров", "Сабина Руденко", "Вадим Семёнов", "Яна Тарасова",
    "Богдан Устинов", "Лариса Фомина", "Эдуард Харитонов", "Кристина Шестакова",
  ];
  const students = studentNames.map((name, index) => ({
    id: 101 + index,
    name,
    group_id: Math.floor(index / 8) + 1,
    phone: `+375 29 100-${String(10 + index).padStart(2, "0")}`,
    status: Math.floor(index / 8) + 1 === 4 ? "archived" : "active",
  }));

  const subjectNames = [
    "Алгоритмы и структуры данных", "Дискретная математика",
    "Базы данных", "Операционные системы",
    "Машинное обучение", "Веб-технологии",
    "Математический анализ", "Теория вероятностей",
    "Компьютерные сети", "Программная инженерия",
    "Статистика и анализ данных", "Проектный практикум",
  ];
  const disciplines = subjectNames.map((name, index) => ({
    id: index + 1,
    name,
    group_id: Math.floor(index / 2) + 1,
    teacher_id: index % 2 === 1 ? 2 : [1, 3, 4, 5, 6, 7][Math.floor(index / 2)],
  }));
  const disciplineTeachers = disciplines.flatMap((discipline) => [
    { discipline_id: discipline.id, teacher_id: discipline.teacher_id, teaches_lab: false },
    { discipline_id: discipline.id, teacher_id: (discipline.teacher_id % 8) + 1, teaches_lab: true },
  ]);

  const weekDate = (week: number, weekday: number): string => {
    const date = new Date();
    const currentWeekday = (date.getUTCDay() + 6) % 7;
    date.setUTCDate(date.getUTCDate() - currentWeekday + week * 7 + weekday);
    return date.toISOString().slice(0, 10);
  };
  let randomSeed = 42;
  const random = () => {
    randomSeed = (randomSeed * 1_664_525 + 1_013_904_223) >>> 0;
    return randomSeed / 4_294_967_296;
  };
  const classes: DemoRow[] = [];
  const statuses: DemoRow[] = [];
  let classId = 1001;
  let statusId = 1;
  for (const [index, discipline] of disciplines.entries()) {
    for (let week = -50; week <= 2; week += 1) {
      const sessions = week % 2 === 0 ? 2 : 1;
      for (let session = 0; session < sessions; session += 1) {
        const id = classId++;
        const date = weekDate(week, (index + session * 2) % 6);
        const lab = session === 1 || (week + discipline.id) % 3 === 0;
        const startHour = 8 + ((discipline.id * 2) % 5) + session * 2;
        const start = `${String(startHour).padStart(2, "0")}:${discipline.id % 2 === 0 ? "30" : "00"}`;
        const endHour = startHour + 1;
        const end = `${String(endHour).padStart(2, "0")}:${discipline.id % 2 === 0 ? "50" : "20"}`;
        const substituted = discipline.id === 2 && week === -1 && session === 0;
        classes.push({
          id,
          discipline_id: discipline.id,
          date,
          time_start: `${start}:00`,
          time_end: `${end}:00`,
          room: `${lab ? "320" : "214"}`,
          kind: lab ? "Лаб" : "Лек",
          teacher_id: substituted ? 3 : null,
          substitution_reason: substituted ? "Болезнь штатного преподавателя" : null,
        });
        if (date <= dateAt(0)) {
          for (const student of students.filter((item) => item.group_id === discipline.group_id)) {
            const value = random();
            const absent = value < 0.13;
            const late = !absent && value > 0.9;
            statuses.push({
              id: statusId++,
              class_id: id,
              student_id: student.id,
              present: !absent,
              late_minutes: late ? 5 + Math.floor(random() * 20) : null,
            });
          }
        }
      }
    }
  }

  const auditTemplates = [
    ["import", "Импорт расписания: добавлено 18 занятий", 2],
    ["class_update", "Изменена пара «Базы данных», ауд. 320", 1],
    ["create", "Добавлена группа ПИ-21", 20],
    ["key_issue", "Выдан ключ входа преподавателю Дмитрию Ковалёву", 1],
    ["profile_update", "Обновлён профиль преподавателя", 3],
    ["report_export", "Выгружена ведомость посещаемости", 2],
    ["login", "Вход в панель администратора", 21],
    ["device_invite", "Создано приглашение для мобильного устройства", 1],
  ] as const;
  const audit = auditTemplates.map(([action, summary, actorId], index) => ({
    id: index + 1,
    action,
    summary,
    actor_id: actorId,
    actor_email: users.find((user) => user.id === actorId)?.email ?? "demo@vsu.by",
    entity: null,
    entity_id: null,
    meta: null,
    ip: index % 2 === 0 ? "192.0.2.10" : null,
    user_agent: null,
    via: action === "login" ? "sso" : null,
    created_at: timeAt(18 + index * 47),
  }));

  const tickets = [
    { id: 1, user_id: 2, subject: "Не отображается группа в расписании", body: "Добрый день! В календаре не вижу занятия группы ИТ-32 на следующую неделю.", status: "in_progress", admin_reply: "Проверяем назначение дисциплины.", admin_id: 1, assigned_to_role: "ADMIN", escalated_by: null, escalated_at: null, claimed_by: 1, claimed_at: timeAt(90), created_at: timeAt(240), updated_at: timeAt(90), resolved_at: null },
    { id: 2, user_id: 3, subject: "Ошибка в ФИО студента", body: "В группе ПИ-21 нужно исправить фамилию студента.", status: "new", admin_reply: null, admin_id: null, assigned_to_role: "DEAN_ADMIN", escalated_by: null, escalated_at: null, claimed_by: null, claimed_at: null, created_at: timeAt(55), updated_at: timeAt(55), resolved_at: null },
    { id: 3, user_id: 5, subject: "Выгрузка отчёта за семестр", body: "Подскажите, как получить общий отчёт по всем группам?", status: "resolved", admin_reply: "Откройте «Пропуски» и нажмите «Экспорт».", admin_id: 1, assigned_to_role: "ADMIN", escalated_by: null, escalated_at: null, claimed_by: 1, claimed_at: timeAt(2_000), created_at: timeAt(2_800), updated_at: timeAt(1_800), resolved_at: timeAt(1_800) },
  ];
  const ticketMessages = [
    { id: 1, ticket_id: 1, user_id: 2, body: "Добрый день! В календаре не вижу занятия группы ИТ-32 на следующую неделю.", created_at: timeAt(240) },
    { id: 2, ticket_id: 1, user_id: 1, body: "Проверяем назначение дисциплины. Обновим ответ здесь.", created_at: timeAt(90) },
    { id: 3, ticket_id: 2, user_id: 3, body: "В группе ПИ-21 нужно исправить фамилию студента.", created_at: timeAt(55) },
    { id: 4, ticket_id: 3, user_id: 5, body: "Подскажите, как получить общий отчёт по всем группам?", created_at: timeAt(2_800) },
    { id: 5, ticket_id: 3, user_id: 1, body: "Откройте «Пропуски», выберите период и нажмите «Экспорт».", created_at: timeAt(1_800) },
  ];

  return {
    deanery: [
      { id: 1, name: "Факультет математики и ИТ", room: "201", phone: "+375 17 555-01-20" },
      { id: 2, name: "Факультет педагогики и психологии", room: "118", phone: "+375 17 555-01-18" },
    ],
    department: [
      { id: 1, name: "Кафедра информатики", deanery_id: 1 },
      { id: 2, name: "Кафедра математического анализа", deanery_id: 1 },
      { id: 3, name: "Кафедра педагогики", deanery_id: 2 },
    ],
    app_user: users,
    teacher: teachers,
    student: students,
    study_group: groups,
    discipline: disciplines,
    discipline_teacher: disciplineTeachers,
    class: classes,
    status: statuses,
    audit_log: audit,
    support_ticket: tickets,
    support_ticket_message: ticketMessages,
    teacher_login_key: [
      { id: 1, teacher_id: 2, key_hash: "demo", key_prefix: "NM-DEMO", issued_at: timeAt(4_000), expires_at: new Date(Date.now() + 20 * 86_400_000).toISOString(), revoked_at: null, last_used_at: timeAt(800), created_by: 1 },
      { id: 2, teacher_id: 3, key_hash: "demo", key_prefix: "NM-TEST", issued_at: timeAt(8_000), expires_at: new Date(Date.now() + 10 * 86_400_000).toISOString(), revoked_at: timeAt(500), last_used_at: null, created_by: 1 },
    ],
    device: [{ id: 2, device_uid: "demo-iphone-14", open_key: "demo", created_at: timeAt(12_000) }],
    device_invitation: [{ id: 1, teacher_id: 5, code_hash: "demo", expires_at: new Date(Date.now() + 600_000).toISOString(), used_at: null }],
    device_nonce: [],
    auth_session: [
      { id: 1, user_id: 1, revoked_at: null, expires_at: new Date(Date.now() + 86_400_000).toISOString() },
      { id: 2, user_id: 20, revoked_at: null, expires_at: new Date(Date.now() + 86_400_000).toISOString() },
    ],
    db_stat: [{ database_size: 82_300_000, data_size: 54_800_000, indexes_size: 27_500_000, tables_count: 18 }],
  };
}

function fieldArguments(field: FieldNode, variables: Variables): Record<string, unknown> {
  return Object.fromEntries(
    field.arguments?.map((argument) => [
      argument.name.value,
      valueFromASTUntyped(argument.value, variables),
    ]) ?? [],
  );
}

function has(object: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function rowsOf(db: DemoDatabase, table: string): DemoRow[] {
  return has(db, table) ? db[table] : [];
}

function relation(
  db: DemoDatabase,
  table: string,
  row: DemoRow,
  field: string,
): { table: string; rows: DemoRow[]; many: boolean } | null {
  const one = (target: string, key = "id", value = row[`${field}_id`]) => ({
    table: target,
    rows: value === null || value === undefined ? [] : rowsOf(db, target).filter((item) => item[key] === value),
    many: false,
  });
  const many = (target: string, key: string, value = row.id) => ({
    table: target,
    rows: rowsOf(db, target).filter((item) => item[key] === value),
    many: true,
  });

  switch (`${table}.${field}`) {
    case "app_user.teacher": return one("teacher", "id", row.id);
    case "app_user.deanery": return one("deanery");
    case "teacher.user": return one("app_user", "id", row.id);
    case "teacher.department": return one("department");
    case "teacher.superior": return one("teacher");
    case "teacher.teacher_assignments": return many("discipline_teacher", "teacher_id");
    case "student.group": return one("study_group", "id", row.group_id);
    case "student.statuses": return many("status", "student_id");
    case "study_group.deanery": return one("deanery");
    case "study_group.curator": return one("teacher");
    case "study_group.students": return many("student", "group_id");
    case "study_group.disciplines": return many("discipline", "group_id");
    case "discipline.teacher": return one("teacher");
    case "discipline.group": return one("study_group", "id", row.group_id);
    case "discipline.teacher_assignments": return many("discipline_teacher", "discipline_id");
    case "discipline.classes": return many("class", "discipline_id");
    case "discipline_teacher.teacher": return one("teacher");
    case "discipline_teacher.discipline": return one("discipline");
    case "class.discipline": return one("discipline");
    case "class.teacher": return one("teacher");
    case "class.statuses": return many("status", "class_id");
    case "status.class": return one("class");
    case "status.student": return one("student");
    case "audit_log.actor": return one("app_user", "id", row.actor_id);
    case "support_ticket.user": return one("app_user", "id", row.user_id);
    case "support_ticket.claimer": return one("app_user", "id", row.claimed_by);
    case "support_ticket.escalated_by_user": return one("app_user", "id", row.escalated_by);
    case "support_ticket.messages": return many("support_ticket_message", "ticket_id");
    case "support_ticket_message.user": return one("app_user", "id", row.user_id);
    case "teacher_login_key.teacher": return one("teacher");
    case "device.teacher": return one("teacher", "id", row.id);
    case "device_invitation.teacher": return one("teacher");
    default: return null;
  }
}

function fieldValue(db: DemoDatabase, table: string, row: DemoRow, field: string): unknown {
  if (has(row, field)) return row[field];
  const linked = relation(db, table, row, field);
  if (!linked) return null;
  return linked.many ? linked.rows : linked.rows[0] ?? null;
}

function like(value: unknown, pattern: unknown, insensitive: boolean): boolean {
  let source = "";
  const text = String(pattern ?? "");
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === "\\" && index + 1 < text.length) {
      source += text[++index].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    } else if (char === "%") source += ".*";
    else if (char === "_") source += ".";
    else source += char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${source}$`, insensitive ? "iu" : "u").test(String(value ?? ""));
}

function comparable(value: unknown): unknown {
  return value === "now()" ? new Date().toISOString() : value;
}

function compare(left: unknown, right: unknown): number {
  if (typeof left === "number" && typeof right === "number") return left - right;
  return String(left).localeCompare(String(right), "ru-RU", { numeric: true });
}

function matchesCondition(db: DemoDatabase, table: string, row: DemoRow, field: string, condition: unknown): boolean {
  const value = fieldValue(db, table, row, field);
  if (!condition || typeof condition !== "object" || Array.isArray(condition)) return value === condition;
  const entries = Object.entries(condition as DemoRow);
  const comparisonOperators = ["_eq", "_neq", "_in", "_nin", "_is_null", "_gt", "_gte", "_lt", "_lte", "_ilike", "_like"];
  if (!entries.some(([key]) => comparisonOperators.includes(key))) {
    if (Array.isArray(value)) {
      return value.some((item) => matchesWhere(db, relation(db, table, row, field)?.table ?? "", item, condition as DemoRow));
    }
    return Boolean(value && typeof value === "object" && matchesWhere(
      db,
      relation(db, table, row, field)?.table ?? "",
      value as DemoRow,
      condition as DemoRow,
    ));
  }
  return entries.every(([operator, expected]) => {
    const left = comparable(value);
    const right = comparable(expected);
    switch (operator) {
      case "_eq": return left === right;
      case "_neq": return left !== right;
      case "_in": return Array.isArray(right) && right.includes(left);
      case "_nin": return Array.isArray(right) && !right.includes(left);
      case "_is_null": return (left === null || left === undefined) === Boolean(right);
      case "_gt": return left !== null && left !== undefined && compare(left, right) > 0;
      case "_gte": return left !== null && left !== undefined && compare(left, right) >= 0;
      case "_lt": return left !== null && left !== undefined && compare(left, right) < 0;
      case "_lte": return left !== null && left !== undefined && compare(left, right) <= 0;
      case "_ilike": return like(left, right, true);
      case "_like": return like(left, right, false);
      default: return true;
    }
  });
}

function matchesWhere(db: DemoDatabase, table: string, row: DemoRow, where: DemoRow): boolean {
  return Object.entries(where).every(([field, condition]) => {
    if (field === "_and") {
      const clauses = Array.isArray(condition) ? condition : [condition];
      return clauses.every((clause) => matchesWhere(db, table, row, clause as DemoRow));
    }
    if (field === "_or") {
      const clauses = Array.isArray(condition) ? condition : [condition];
      return clauses.some((clause) => matchesWhere(db, table, row, clause as DemoRow));
    }
    if (field === "_not") return !matchesWhere(db, table, row, condition as DemoRow);
    return matchesCondition(db, table, row, field, condition);
  });
}

function orderParts(order: unknown): [string, unknown][] {
  const objects = Array.isArray(order) ? order : order && typeof order === "object" ? [order] : [];
  return objects.flatMap((item) => Object.entries(item as DemoRow));
}

function orderedRows(db: DemoDatabase, table: string, rows: DemoRow[], order: unknown): DemoRow[] {
  const parts = orderParts(order);
  if (parts.length === 0) return [...rows];
  return [...rows].sort((a, b) => {
    for (const [field, direction] of parts) {
      let left = fieldValue(db, table, a, field);
      let right = fieldValue(db, table, b, field);
      if (direction && typeof direction === "object") {
        const [nested, nestedDirection] = Object.entries(direction as DemoRow)[0] ?? [];
        if (nested && left && right && typeof left === "object" && typeof right === "object") {
          left = (left as DemoRow)[nested];
          right = (right as DemoRow)[nested];
          const result = left === right ? 0 : left === null || left === undefined ? -1 : right === null || right === undefined ? 1 : left < right ? -1 : 1;
          if (result !== 0) return nestedDirection === "desc" ? -result : result;
          continue;
        }
      }
      const result = left === right ? 0 : left === null || left === undefined ? -1 : right === null || right === undefined ? 1 : left < right ? -1 : 1;
      if (result !== 0) return direction === "desc" ? -result : result;
    }
    return 0;
  });
}

function selectedRows(db: DemoDatabase, table: string, rows: DemoRow[], args: DemoRow): DemoRow[] {
  const where = args.where && typeof args.where === "object" ? args.where as DemoRow : {};
  const filtered = rows.filter((row) => matchesWhere(db, table, row, where));
  const ordered = orderedRows(db, table, filtered, args.order_by);
  const offset = Math.max(0, Number(args.offset ?? 0));
  const limit = args.limit === undefined ? ordered.length : Math.max(0, Number(args.limit));
  return ordered.slice(offset, offset + limit);
}

function projectRaw(value: unknown, selection: SelectionSetNode | undefined, variables: Variables): unknown {
  if (!selection || !value || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => projectRaw(item, selection, variables));
  const result: DemoRow = {};
  for (const item of selection.selections) {
    if (item.kind !== "Field") continue;
    const name = item.name.value;
    const alias = item.alias?.value ?? name;
    const raw = (value as DemoRow)[name];
    result[alias] = projectRaw(raw, item.selectionSet, variables);
  }
  return result;
}

function projectRow(
  db: DemoDatabase,
  table: string,
  row: DemoRow,
  selection: SelectionSetNode | undefined,
  variables: Variables,
): DemoRow {
  const result: DemoRow = {};
  for (const item of selection?.selections ?? []) {
    if (item.kind !== "Field") continue;
    const name = item.name.value;
    const alias = item.alias?.value ?? name;
    if (name === "__typename") {
      result[alias] = table;
      continue;
    }
    const args = fieldArguments(item, variables);
    const aggregate = name.endsWith("_aggregate") ? name.slice(0, -10) : null;
    const linked = relation(db, table, row, aggregate ?? name);
    if (linked) {
      const selected = selectedRows(db, linked.table, linked.rows, args);
      if (aggregate) {
        result[alias] = projectRaw({ aggregate: { count: selected.length } }, item.selectionSet, variables);
      } else if (linked.many) {
        result[alias] = selected.map((child) => projectRow(db, linked.table, child, item.selectionSet, variables));
      } else {
        result[alias] = selected[0] ? projectRow(db, linked.table, selected[0], item.selectionSet, variables) : null;
      }
    } else {
      result[alias] = projectRaw(row[name], item.selectionSet, variables);
    }
  }
  return result;
}

function byPrimaryKey(rows: DemoRow[], keys: DemoRow): DemoRow[] {
  return rows.filter((row) => Object.entries(keys).every(([key, value]) => row[key] === value));
}

function safeCopy(input: DemoRow): DemoRow {
  return Object.fromEntries(Object.entries(input).filter(([key]) => !["__proto__", "prototype", "constructor"].includes(key)));
}

function normalizeSet(input: DemoRow): DemoRow {
  return Object.fromEntries(Object.entries(safeCopy(input)).map(([key, value]) => [key, value === "now()" ? new Date().toISOString() : value]));
}

function insertRow(db: DemoDatabase, table: string, input: DemoRow): DemoRow {
  const value = normalizeSet(input);
  if (table !== "discipline_teacher" && (value.id === null || value.id === undefined)) {
    value.id = Math.max(0, ...rowsOf(db, table).map((row) => Number(row.id) || 0)) + 1;
  }
  const now = new Date().toISOString();
  if (table === "student") value.status ??= "active";
  if (table === "study_group") value.status ??= "active";
  if (table === "class") value.teacher_id ??= null;
  if (table === "support_ticket") {
    value.status ??= "new";
    value.created_at ??= now;
    value.updated_at ??= now;
    value.assigned_to_role ??= "DEAN_ADMIN";
    value.escalated_by ??= null;
    value.escalated_at ??= null;
    value.claimed_by ??= null;
    value.claimed_at ??= null;
  }
  if (table === "support_ticket_message" || table === "audit_log") value.created_at ??= now;
  if (table === "teacher_login_key") {
    value.issued_at ??= now;
    value.revoked_at ??= null;
    value.last_used_at ??= null;
  }
  if (table === "teacher" && value.user && typeof value.user === "object") {
    const nested = (value.user as DemoRow).data;
    if (nested && typeof nested === "object") {
      rowsOf(db, "app_user").push(normalizeSet({ ...(nested as DemoRow), id: value.id }));
    }
    delete value.user;
  }
  rowsOf(db, table).push(value);
  return value;
}

function deleteRelated(db: DemoDatabase, table: string, removed: DemoRow[]): void {
  if (table === "support_ticket") {
    const ids = new Set(removed.map((row) => row.id));
    db.support_ticket_message = db.support_ticket_message.filter((row) => !ids.has(row.ticket_id));
  }
  if (table === "class") {
    const ids = new Set(removed.map((row) => row.id));
    db.status = db.status.filter((row) => !ids.has(row.class_id));
  }
  if (table === "student") {
    const ids = new Set(removed.map((row) => row.id));
    db.status = db.status.filter((row) => !ids.has(row.student_id));
  }
  if (table === "discipline") {
    const ids = new Set(removed.map((row) => row.id));
    db.discipline_teacher = db.discipline_teacher.filter((row) => !ids.has(row.discipline_id));
  }
}

function projectMutation(
  db: DemoDatabase,
  table: string,
  rows: DemoRow[],
  selection: SelectionSetNode | undefined,
  variables: Variables,
  affectedRows = rows.length,
): DemoRow {
  const result: DemoRow = {};
  for (const item of selection?.selections ?? []) {
    if (item.kind !== "Field") continue;
    const name = item.name.value;
    const alias = item.alias?.value ?? name;
    if (name === "returning") {
      result[alias] = rows.map((row) => projectRow(db, table, row, item.selectionSet, variables));
    } else if (name === "affected_rows") result[alias] = affectedRows;
  }
  return result;
}

function executeQuery(db: DemoDatabase, field: FieldNode, variables: Variables): unknown {
  const name = field.name.value;
  if (name === "__typename") return "Query";
  const args = fieldArguments(field, variables);
  if (name.endsWith("_aggregate")) {
    const table = name.slice(0, -10);
    const rows = selectedRows(db, table, rowsOf(db, table), { where: args.where });
    return projectRaw({ aggregate: { count: rows.length } }, field.selectionSet, variables);
  }
  if (name.endsWith("_by_pk")) {
    const table = name.slice(0, -6);
    const row = byPrimaryKey(rowsOf(db, table), args)[0];
    return row ? projectRow(db, table, row, field.selectionSet, variables) : null;
  }
  const rows = selectedRows(db, name, rowsOf(db, name), args);
  return rows.map((row) => projectRow(db, name, row, field.selectionSet, variables));
}

function executeMutation(db: DemoDatabase, field: FieldNode, variables: Variables): unknown {
  const name = field.name.value;
  const match = /^(insert|update|delete)_(.+?)(_one|_by_pk)?$/.exec(name);
  if (!match) throw new Error(`Демо-мутация ${name} не поддерживается`);
  const [, action, table, suffix] = match;
  if (!has(db, table)) throw new Error(`Демо-таблица ${table} не найдена`);
  const args = fieldArguments(field, variables);

  if (action === "insert") {
    const input = suffix === "_one" ? args.object : args.objects;
    const objects = Array.isArray(input) ? input : [input];
    const inserted = objects.filter((item): item is DemoRow => Boolean(item && typeof item === "object")).map((item) => insertRow(db, table, item));
    return suffix === "_one"
      ? projectRow(db, table, inserted[0], field.selectionSet, variables)
      : projectMutation(db, table, inserted, field.selectionSet, variables);
  }

  const keys = suffix === "_by_pk" ? (args.pk_columns ?? args) as DemoRow : null;
  const where = keys ?? (args.where && typeof args.where === "object" ? args.where as DemoRow : {});
  const matched = keys ? byPrimaryKey(rowsOf(db, table), where) : selectedRows(db, table, rowsOf(db, table), { where });

  if (action === "update") {
    const set = args._set && typeof args._set === "object" ? normalizeSet(args._set as DemoRow) : {};
    for (const row of matched) Object.assign(row, set);
    return suffix === "_by_pk"
      ? matched[0] ? projectRow(db, table, matched[0], field.selectionSet, variables) : null
      : projectMutation(db, table, matched, field.selectionSet, variables);
  }

  const removed = [...matched];
  deleteRelated(db, table, removed);
  db[table] = rowsOf(db, table).filter((row) => !removed.includes(row));
  return suffix === "_by_pk"
    ? removed[0] ? projectRow(db, table, removed[0], field.selectionSet, variables) : null
    : projectMutation(db, table, removed, field.selectionSet, variables);
}

export async function demoGraphql<T>(query: string, variables?: Record<string, unknown>): Promise<GqlResult<T>> {
  try {
    const document = parse(query);
    const operation = document.definitions.find((definition): definition is OperationDefinitionNode => definition.kind === "OperationDefinition");
    if (!operation) throw new Error("GraphQL-операция не найдена");
    const db = database();
    const data: DemoRow = {};
    for (const field of operation.selectionSet.selections) {
      if (field.kind !== "Field") continue;
      data[field.alias?.value ?? field.name.value] = operation.operation === "mutation"
        ? executeMutation(db, field, variables)
        : executeQuery(db, field, variables);
    }
    return { data: data as T };
  } catch (error) {
    return { errors: [{ message: error instanceof Error ? error.message : String(error) }] };
  }
}
