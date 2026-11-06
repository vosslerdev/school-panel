// Конфигурации сущностей и построители GraphQL-запросов.
// Код общий для серверных маршрутов (RPC) — секретов здесь нет.

export type EntityKey = "teacher" | "student" | "group" | "discipline" | "class" | "deanery" | "department";

export type FieldType = "text" | "number" | "date" | "time" | "select" | "enum";

/** Статичный вариант для type: "enum" и фильтров-переключателей. */
export interface EnumOption {
  value: string;
  label: string;
}

export interface FieldConfig {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** Для type: "select" — сущность, из которой берутся варианты */
  refEntity?: EntityKey;
  /** Для type: "enum" — статичный набор значений (колонка с CHECK в БД) */
  options?: EnumOption[];
}

export interface FilterConfig {
  name: string;
  label: string;
  refEntity?: EntityKey;
  /** фильтр по перечислению вместо связи */
  options?: EnumOption[];
}

export interface EntityConfig {
  key: EntityKey;
  /** имя таблицы и корневого GraphQL-поля */
  table: string;
  label: string;
  title: string;
  /** поле для отображения строки сущности в списках выбора */
  labelField: string;
  searchFields: string[];
  fields: FieldConfig[];
  /** Сущность связана с учётной записью: создание идёт вместе с app_user
   *  (почта + сгенерированный пароль). Только преподаватели — студенты
   *  учётных записей не имеют (решение владельца 2026-10-15). */
  userLinked?: { role: "TEACHER"; profileTable: string; relName: string };
  filters?: FilterConfig[];
  orderBy?: Record<string, "asc" | "desc">;
}

export const PAGE_SIZE = 10;

export const ENTITIES: Record<EntityKey, EntityConfig> = {
  teacher: {
    key: "teacher",
    table: "teacher",
    label: "Преподаватели",
    title: "Преподаватель",
    labelField: "name",
    searchFields: ["name"],
    userLinked: { role: "TEACHER", profileTable: "teacher", relName: "teacher" },
    fields: [
      { name: "name", label: "ФИО", type: "text", required: true },
      { name: "position", label: "Должность", type: "text", required: true },
      { name: "academic_degree", label: "Учёная степень", type: "text" },
      { name: "academic_title", label: "Учёное звание", type: "text" },
      { name: "department_id", label: "Кафедра", type: "select", refEntity: "department" },
      { name: "superior_id", label: "Непосредственный руководитель", type: "select", refEntity: "teacher" },
      { name: "phone", label: "Телефон", type: "text" },
      { name: "office", label: "Кабинет", type: "text" },
    ],
  },
  student: {
    key: "student",
    table: "student",
    label: "Студенты",
    title: "Студент",
    labelField: "name",
    searchFields: ["name"],
    fields: [
      { name: "name", label: "ФИО", type: "text", required: true },
      {
        name: "group_id",
        label: "Группа",
        type: "select",
        required: true,
        refEntity: "group",
      },
      { name: "phone", label: "Телефон", type: "text" },
      {
        name: "status",
        label: "Статус",
        type: "enum",
        options: [
          { value: "active", label: "Учится" },
          { value: "archived", label: "В архиве" },
        ],
      },
    ],
    filters: [
      { name: "group_id", label: "Группа", refEntity: "group" },
      {
        name: "status",
        label: "Статус",
        options: [
          { value: "active", label: "Учится" },
          { value: "archived", label: "В архиве" },
        ],
      },
    ],
  },
  group: {
    key: "group",
    table: "study_group",
    label: "Группы",
    title: "Группа",
    labelField: "name",
    searchFields: ["name"],
    fields: [
      { name: "name", label: "Название", type: "text", required: true },
      { name: "year", label: "Год набора", type: "number", required: true },
      {
        name: "deanery_id",
        label: "Деканат",
        type: "select",
        refEntity: "deanery",
        required: true,
      },
      {
        name: "curator_id",
        label: "Куратор",
        type: "select",
        refEntity: "teacher",
      },
      {
        name: "status",
        label: "Статус",
        type: "enum",
        options: [
          { value: "active", label: "Действует" },
          { value: "graduated", label: "Выпущена" },
        ],
      },
    ],
    filters: [
      { name: "deanery_id", label: "Деканат", refEntity: "deanery" },
      {
        name: "status",
        label: "Статус",
        options: [
          { value: "active", label: "Действует" },
          { value: "graduated", label: "Выпущена" },
        ],
      },
    ],
  },
  discipline: {
    key: "discipline",
    table: "discipline",
    label: "Дисциплины",
    title: "Дисциплина",
    labelField: "name",
    searchFields: ["name"],
    fields: [
      { name: "name", label: "Название", type: "text", required: true },
      { name: "teacher_id", label: "Преподаватели", type: "select", required: true, refEntity: "teacher" },
      { name: "group_id", label: "Группа", type: "select", required: true, refEntity: "group" },
    ],
    filters: [
      { name: "teacher_id", label: "Преподаватель", refEntity: "teacher" },
      { name: "group_id", label: "Группа", refEntity: "group" },
    ],
  },
  class: {
    key: "class",
    table: "class",
    label: "Занятия",
    title: "Занятие",
    labelField: "room",
    searchFields: ["room"],
    orderBy: { date: "desc", id: "desc" },
    fields: [
      { name: "discipline_id", label: "Дисциплина", type: "select", required: true, refEntity: "discipline" },
      { name: "kind", label: "Тип занятия", type: "text" },
      { name: "date", label: "Дата", type: "date", required: true },
      { name: "time_start", label: "Начало", type: "time", required: true },
      { name: "time_end", label: "Конец", type: "time", required: true },
      { name: "room", label: "Аудитория", type: "text", required: true },
      { name: "teacher_id", label: "Назначенный преподаватель", type: "select", refEntity: "teacher" },
      { name: "substitution_reason", label: "Причина замены", type: "text" },
    ],
    filters: [{ name: "discipline_id", label: "Дисциплина", refEntity: "discipline" }],
  },
  deanery: {
    key: "deanery",
    table: "deanery",
    label: "Деканаты",
    title: "Деканат",
    labelField: "name",
    searchFields: ["name"],
    fields: [
      { name: "name", label: "Название", type: "text", required: true },
      { name: "room", label: "Аудитория", type: "text" },
      { name: "phone", label: "Телефон", type: "text" },
    ],
  },
  department: {
    key: "department",
    table: "department",
    label: "Кафедры",
    title: "Кафедра",
    labelField: "name",
    searchFields: ["name"],
    fields: [
      { name: "name", label: "Название", type: "text", required: true },
      { name: "deanery_id", label: "Деканат", type: "select", required: true, refEntity: "deanery" },
    ],
    filters: [{ name: "deanery_id", label: "Деканат", refEntity: "deanery" }],
  },
};

export function isEntityKey(v: string): v is EntityKey {
  return v in ENTITIES;
}

// ---------- построение where ----------

export interface ListParams {
  search?: string;
  page?: number;
  filters?: Record<string, string>;
}

type BoolExp = Record<string, unknown>;

export function buildWhere(cfg: EntityConfig, params: ListParams): BoolExp {
  const clauses: BoolExp[] = [];

  const q = params.search?.trim();
  if (q) {
    const ilike = { _ilike: `%${q.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%` };
    const alternatives: BoolExp[] = cfg.searchFields.map((f) => ({ [f]: ilike }));
    if (cfg.key === "student") {
      alternatives.push({ phone: ilike }, { group: { name: ilike } });
    }
    clauses.push(alternatives.length === 1 ? alternatives[0] : { _or: alternatives });
  }

  for (const [name, value] of Object.entries(params.filters ?? {})) {
    if (!value) continue;
    // enum-фильтры сравниваются строкой (значения с CHECK в БД),
    // остальные — числовыми ключами связей
    const isEnum = cfg.filters?.some((f) => f.name === name && f.options);
    if (cfg.key === "discipline" && name === "teacher_id") {
      clauses.push({ teacher_assignments: { teacher_id: { _eq: Number(value) } } });
    } else {
      clauses.push({ [name]: { _eq: isEnum ? value : Number(value) } });
    }
  }

  if (clauses.length === 0) return {};
  if (clauses.length === 1) return clauses[0];
  return { _and: clauses };
}

// ---------- построение запросов ----------

/** GraphQL-тип переменной для поля */
function gqlType(f: FieldConfig): string {
  if (f.type === "number" || f.type === "select") return "Int";
  if (f.type === "date") return "date";
  if (f.type === "time") return "time";
  return "String";
}

/** имя связи для select-поля: FK-колонка group_id -> связь group */
export function relName(f: FieldConfig): string {
  return f.name.replace(/_id$/, "");
}

/** скалярные поля, включая id */
function scalarFields(cfg: EntityConfig): string {
  return ["id", ...cfg.fields.filter((f) => f.type !== "select").map((f) => f.name)].join(" ");
}

/** вложенные выборки: связи для select-полей и учётная запись для userLinked */
function nestedFields(cfg: EntityConfig): string {
  const parts = cfg.fields
    .filter((f) => f.type === "select" && f.refEntity)
    .map((f) => `${relName(f)} { id ${ENTITIES[f.refEntity!].labelField} }`);
  if (cfg.key === "discipline") {
    parts.push("teacher_assignments { teacher_id teaches_lab teacher { id name } }");
  }
  if (cfg.userLinked) parts.push("user { id email }");
  return parts.join(" ");
}

export function buildListQuery(cfg: EntityConfig): string {
  const t = cfg.table;
  const orderBy = cfg.orderBy ?? { [cfg.labelField]: "asc" };
  const orderByLiteral = Object.entries(orderBy)
    .map(([f, dir]) => `${f}: ${dir}`)
    .join(", ");
  return `
query List($limit: Int!, $offset: Int!, $where: ${t}_bool_exp!) {
  items: ${t}(limit: $limit, offset: $offset, where: $where, order_by: { ${orderByLiteral} }) {
    ${scalarFields(cfg)}
    ${nestedFields(cfg)}
  }
  total: ${t}_aggregate(where: $where) {
    aggregate { count }
  }
}`;
}

export function buildGetQuery(cfg: EntityConfig): string {
  return `
query Get($id: Int!) {
  row: ${cfg.table}_by_pk(id: $id) {
    ${scalarFields(cfg)}
    ${nestedFields(cfg)}
  }
}`;
}

export function buildOptionsQuery(ref: EntityKey): string {
  const cfg = ENTITIES[ref];
  return `
query Options {
  items: ${cfg.table}(limit: 1000, order_by: { ${cfg.labelField}: asc }) {
    id
    label: ${cfg.labelField}
    ${nestedFields(cfg)}
  }
}`;
}

/** Счётчики всех сущностей одним запросом */
export function buildStatsQuery(): string {
  const roots = Object.values(ENTITIES)
    .map((e) => `  ${e.key}: ${e.table}_aggregate { aggregate { count } }`)
    .join("\n");
  return `query Stats {\n${roots}\n}`;
}

/** Мутация создания. Для userLinked — атомарная вставка user + профиль (nested insert). */
export function buildCreateMutation(cfg: EntityConfig): {
  query: string;
  buildVariables: (
    data: Record<string, string>,
    passwordHash?: string | null,
    passwordTemporary?: boolean,
  ) => Record<string, unknown>;
} {
  const fieldVars = cfg.fields
    .map((f) => `$${f.name}: ${gqlType(f)}`)
    .join(", ");

  const profileObject = cfg.fields
    .map((f) => `${f.name}: $${f.name}`)
    .join(", ");

  if (cfg.userLinked) {
    // Профиль — корень мутации, user вложен через FK-связь (<profile>.user):
    // nested-insert работает только на FK-based relationships, причём
    // Constellation 0.7.1 его не поддерживает вовсе — такие запросы
    // маршрутизируются через Hasura (см. route.ts).
    // Временный пароль при создании (решение владельца 2026-10-21): сервер
    // генерирует пароль, показывает один раз и ставит password_temporary —
    // при первом входе система потребует задать свой пароль модальным окном.
    const query = `
mutation Create($email: String!, $passwordHash: String!, $passwordTemporary: Boolean${fieldVars ? ", " + fieldVars : ""}) {
  insert_${cfg.table}(objects: [{
    ${profileObject},
    user: { data: { email: $email, password_hash: $passwordHash, password_temporary: $passwordTemporary, role: "${cfg.userLinked.role}" } }
  }]) {
    returning { id }
  }
}`;
    return {
      query,
      buildVariables: (data, passwordHash, passwordTemporary = false) => ({
        email: data.email,
        passwordHash,
        passwordTemporary,
        ...pickFieldValues(cfg, data),
      }),
    };
  }

  const query = `
mutation Create(${fieldVars}) {
  insert_${cfg.table}(objects: [{ ${profileObject} }]) {
    returning { id }
  }
}`;
  return {
    query,
    buildVariables: (data) => pickFieldValues(cfg, data),
  };
}

/** Мутация изменения профиля (учётные данные user в 0.1.0 не редактируются). */
export function buildUpdateMutation(cfg: EntityConfig): string {
  const fieldVars = cfg.fields
    .map((f) => `$${f.name}: ${gqlType(f)}`)
    .join(", ");
  return `
mutation Update($id: Int!${fieldVars ? ", " + fieldVars : ""}) {
  update_${cfg.table}_by_pk(
    pk_columns: { id: $id },
    _set: { ${cfg.fields.map((f) => `${f.name}: $${f.name}`).join(", ")} }
  ) { id }
}`;
}

export function buildDeleteMutation(cfg: EntityConfig): string {
  return `
mutation Delete($id: Int!) {
  delete_${cfg.table}_by_pk(id: $id) { id }
}`;
}

function pickFieldValues(cfg: EntityConfig, data: Record<string, string>): Record<string, unknown> {
  // Constellation требует, чтобы все объявленные переменные присутствовали:
  // текстовые поля передаются пустой строкой, числовые/ссылки — явным null.
  const out: Record<string, unknown> = {};
  for (const f of cfg.fields) {
    const raw = data[f.name];
    if (f.type === "number" || f.type === "select") {
      out[f.name] = raw === undefined || raw === "" ? null : Number(raw);
    } else {
      out[f.name] = raw ?? "";
    }
  }
  return out;
}

// ---------- типы строк ----------

export type Row = Record<string, unknown> & { id: number };

export interface ListResult {
  items: Row[];
  total: number;
}

export interface Option {
  id: number;
  label: string;
}
