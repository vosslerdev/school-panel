import "server-only";

import { gql, gqlAdmin, Runner } from "@/lib/graphql";
import { Role } from "@/lib/jwt";
import { hashPassword } from "@/lib/password";

// Список всех учётных записей — только администратору (страница «Все пользователи»).
// Запрос идёт от его роли: у ADMIN полные права на app_user/teacher.
// Поиск, фильтр по роли и постраничность выполняет сервер — весь список
// (а вместе с ним аватары) в HTML не отправляем. Студентов в списке нет:
// учётные записи есть только у преподавателей и администраторов.

export interface UserCard {
  id: number;
  email: string;
  role: Role;
  /** ФИО из профиля (teacher); у администратора — почта */
  name: string;
  avatar: string | null;
  bio: string | null;
  giftPrefs: string | null;
  phone: string | null;
  position: string | null;
  office: string | null;
  /** учёная степень и учёное звание — заполняет сам преподаватель */
  academicDegree: string | null;
  academicTitle: string | null;
  /** группа студента, кафедра преподавателя */
  place: string | null;
  /** непосредственный руководитель преподавателя */
  superior: string | null;
  /** деканат учётки DEAN_ADMIN (ADR-001); у остальных ролей null */
  deaneryName: string | null;
}

export interface UserQuery {
  /** поиск по ФИО, почте, телефону, должности, кабинету, кафедре/группе */
  q?: string;
  role?: Role | "ALL";
  page?: number;
  size?: number;
}

export interface UserPage {
  items: UserCard[];
  total: number;
  page: number;
  pages: number;
  /** сколько записей у каждой роли — для переключателя фильтра */
  counts: Record<Role, number>;
}

export const USERS_PAGE_SIZE = 24;

interface UserRow {
  id: number;
  email: string;
  role: Role;
  /** ФИО администратора: у преподавателя ФИО берётся из строки teacher */
  name: string | null;
  avatar: string | null;
  bio: string | null;
  gift_prefs: string | null;
  deanery: { name: string } | null;
  teacher: {
    name: string;
    avatar: string | null;
    bio: string | null;
    gift_prefs: string | null;
    phone: string | null;
    position: string | null;
    office: string | null;
    academic_degree: string | null;
    academic_title: string | null;
    department: { name: string } | null;
    superior: { name: string } | null;
  } | null;
}

const USER_QUERY = `
  items: app_user(where: $where, order_by: { id: asc }, limit: $limit, offset: $offset) {
    id email role name avatar bio gift_prefs
    deanery { name }
    teacher {
      name avatar bio gift_prefs phone position office academic_degree academic_title
      department { name }
      superior { name }
    }
  }
  total: app_user_aggregate(where: $where) { aggregate { count } }`;

async function must<T>(res: { data?: T; errors?: { message: string }[] }): Promise<T> {
  if (res.errors || !res.data) {
    throw new Error(res.errors?.map((e) => e.message).join("; ") ?? "Ошибка запроса");
  }
  return res.data;
}

export async function getAllUsers(query: UserQuery = {}, run: Runner = gql): Promise<UserPage> {
  const size = query.size ?? USERS_PAGE_SIZE;
  const wanted = Math.max(1, query.page ?? 1);

  let page = await fetchUserPage(buildWhere(query), size, (wanted - 1) * size, run);
  if (page.total > 0 && page.items.length === 0 && wanted > 1) {
    const pages = Math.ceil(page.total / size);
    page = await fetchUserPage(buildWhere(query), size, (pages - 1) * size, run);
  }
  const pages = Math.max(1, Math.ceil(page.total / size));
  const counts = await getRoleCounts(run);

  return {
    items: page.items.map(toCard),
    total: page.total,
    page: Math.min(wanted, pages),
    pages,
    counts,
  };
}

function buildWhere(query: UserQuery): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  if (query.role && query.role !== "ALL") where.role = { _eq: query.role };
  const q = (query.q ?? "").trim();
  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    where._or = [
      { email: { _ilike: pattern } },
      { teacher: { name: { _ilike: pattern } } },
      { teacher: { phone: { _ilike: pattern } } },
      { teacher: { position: { _ilike: pattern } } },
      { teacher: { office: { _ilike: pattern } } },
      { teacher: { department: { name: { _ilike: pattern } } } },
    ];
  }
  return where;
}

async function fetchUserPage(
  where: Record<string, unknown>,
  limit: number,
  offset: number,
  run: Runner,
): Promise<{ items: UserRow[]; total: number }> {
  const data = await must<{ items: UserRow[]; total: { aggregate: { count: number } } }>(
    await run(`query AllUsers($where: app_user_bool_exp!, $limit: Int!, $offset: Int!) {${USER_QUERY}}`, {
      where,
      limit,
      offset,
    }),
  );
  return { items: data.items, total: data.total.aggregate.count };
}

/** Счётчики по ролям: три агрегата одним запросом (group_by на Constellation
 * 0.7.1 нет — см. AGENTS.md п.7, проверено 2026-10-14). */
async function getRoleCounts(run: Runner): Promise<Record<Role, number>> {
  const data = await must<{
    admin: { aggregate: { count: number } };
    teacher: { aggregate: { count: number } };
    dean: { aggregate: { count: number } };
  }>(
    await run(
      `query RoleCounts {
  admin: app_user_aggregate(where: { role: { _eq: "ADMIN" } }) { aggregate { count } }
  teacher: app_user_aggregate(where: { role: { _eq: "TEACHER" } }) { aggregate { count } }
  dean: app_user_aggregate(where: { role: { _eq: "DEAN_ADMIN" } }) { aggregate { count } }
}`,
    ),
  );
  return {
    ADMIN: data.admin.aggregate.count,
    TEACHER: data.teacher.aggregate.count,
    DEAN_ADMIN: data.dean.aggregate.count,
  };
}

function toCard(u: UserRow): UserCard {
  if (u.teacher) {
    return {
      id: u.id,
      email: u.email,
      role: u.role,
      name: u.teacher.name,
      avatar: u.teacher.avatar ?? u.avatar,
      bio: u.teacher.bio ?? u.bio,
      giftPrefs: u.teacher.gift_prefs ?? u.gift_prefs,
      phone: u.teacher.phone,
      position: u.teacher.position,
      office: u.teacher.office,
      academicDegree: u.teacher.academic_degree,
      academicTitle: u.teacher.academic_title,
      place: u.teacher.department?.name ?? null,
      superior: u.teacher.superior?.name ?? null,
      deaneryName: null,
    };
  }
  return {
    id: u.id,
    email: u.email,
    role: u.role,
    // у администратора нет строки teacher — ФИО из app_user, иначе почта
    name: u.name ?? u.email,
    avatar: u.avatar,
    bio: u.bio,
    giftPrefs: u.gift_prefs,
    phone: null,
    position: null,
    office: null,
    academicDegree: null,
    academicTitle: null,
    place: null,
    superior: null,
    deaneryName: u.deanery?.name ?? null,
  };
}

/** Экранирование спецсимволов LIKE/ILIKE, чтобы «%» в запросе не ловил всё. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

// ---------- создание учётной записи администратора ----------

/**
 * Больше пяти администраторов не заводим (решение владельца): админ — это
 * человек, который может править любые данные, и лишние такие учётные записи
 * размножают точки входа. Ограничение проверяется на сервере, форма его
 * только показывает.
 */
export const MAX_ADMINS = 5;

const ADMINS_QUERY = `
  query Admins($limit: Int!) {
    items: app_user(where: { role: { _eq: "ADMIN" } }, limit: $limit, order_by: { id: asc }) {
      id email
    }
    total: app_user_aggregate(where: { role: { _eq: "ADMIN" } }) { aggregate { count } }
  }`;

const EMAIL_TAKEN = `
  query ByEmail($email: String!) {
    items: app_user(where: { email: { _eq: $email } }, limit: 1) { id email }
  }`;

const INSERT_USER = `
  mutation InsertUser($email: String!, $hash: String!, $role: String!, $deanery: Int) {
    insert_app_user(objects: [{ email: $email, password_hash: $hash, role: $role, deanery_id: $deanery }]) {
      returning { id email }
    }
  }`;

const DEANERY_BY_ID = `
  query Deanery($id: Int!) {
    items: deanery(where: { id: { _eq: $id } }, limit: 1) { id }
  }`;

export type CreateAdminResult = { ok: true; id: number; email: string } | { ok: false; message: string };

/**
 * Заводит учётную запись администратора: глобального (ADMIN) или, с
 * `deaneryId`, администратора деканата (DEAN_ADMIN, ADR-001 — видит только
 * свой деканат). Пароль задаёт тот, кто создаёт, и передаёт его новому
 * администратору из рук в руки. Потом пароль админа деканата может
 * сбросить глобальный администратор на «Профиле» (/api/users/password);
 * пароль глобального администратора — только скрипт
 * `scripts/create_user.py --reset`.
 */
export async function createAdmin(
  email: string,
  password: string,
  opts: { deaneryId?: number } = {},
  run: Runner = gql,
): Promise<CreateAdminResult> {
  const deaneryId = opts.deaneryId ?? null;
  const role: Role = deaneryId === null ? "ADMIN" : "DEAN_ADMIN";

  // лимит — про глобальных администраторов: админ деканата полного доступа
  // не получает, их число естественно ограничено числом деканатов
  if (role === "ADMIN") {
    const admins = await run<{
      items: { id: number; email: string }[];
      total: { aggregate: { count: number } };
    }>(ADMINS_QUERY, { limit: MAX_ADMINS + 1 });
    if (admins.errors) {
      return { ok: false, message: `не удалось проверить список администраторов: ${admins.errors.map((e) => e.message).join("; ")}` };
    }
    if ((admins.data?.total.aggregate.count ?? 0) >= MAX_ADMINS) {
      return { ok: false, message: `Администраторов уже ${MAX_ADMINS} — больше завести нельзя` };
    }
  } else {
    // деканат проверяем заранее: нарушение FK из Constellation приходит
    // без текста (AGENTS.md п.7) — так у формы будет понятное сообщение
    const found = await run<{ items: { id: number }[] }>(DEANERY_BY_ID, { id: deaneryId });
    if (found.errors || (found.data?.items.length ?? 0) === 0) {
      return { ok: false, message: "Деканат не найден" };
    }
  }

  const taken = await gqlAdmin<{ items: { id: number; email: string }[] }>(EMAIL_TAKEN, { email });
  if (taken.errors) {
    return { ok: false, message: `не удалось проверить почту: ${taken.errors.map((e) => e.message).join("; ")}` };
  }
  if ((taken.data?.items.length ?? 0) > 0) {
    return { ok: false, message: "Учётная запись с такой почтой уже есть" };
  }

  const res = await run<{ insert_app_user: { returning: { id: number; email: string }[] } }>(INSERT_USER, {
    email,
    hash: hashPassword(password),
    role,
    deanery: deaneryId,
  });
  if (res.errors) {
    // Нарушение уникальности приходит как «internal server error» без текста
    // (Constellation 0.7.1, AGENTS.md п.7) — выше мы её уже отсекли проверкой.
    return { ok: false, message: res.errors.map((e) => e.message).join("; ") };
  }
  const created = res.data?.insert_app_user.returning[0];
  if (!created) return { ok: false, message: "Учётная запись не создана" };
  return { ok: true, id: created.id, email: created.email };
}
