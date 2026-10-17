import "server-only";

import { MAX_AVATAR_BYTES, decodeDataUrl, removeAvatarFile, saveAvatarFile } from "@/lib/avatar";
import { gql, gqlAdmin, Runner } from "@/lib/graphql";
import { Role } from "@/lib/jwt";
import { prepareEmail } from "@/lib/validation";

/** Лимит аватара в байтах декодированного изображения (проверяет сервер). */
export { MAX_AVATAR_BYTES };

const LIMITS = {
  name: 200,
  bio: 2000,
  giftPrefs: 500,
  position: 200,
  academicDegree: 200,
  academicTitle: 200,
  phone: 50,
  office: 100,
};

export interface TeacherProfile {
  phone: string | null;
  position: string | null;
  academicDegree: string | null;
  academicTitle: string | null;
  office: string | null;
}

export interface MyProfile {
  id: number;
  role: string;
  email: string;
  /** ФИО: у преподавателя из `teacher`, у администратора — из `app_user` */
  name: string | null;
  avatar: string | null;
  bio: string | null;
  giftPrefs: string | null;
  teacher: TeacherProfile | null;
}

function must<T>(res: { data?: T; errors?: { message: string }[] }): T {
  if (res.errors || !res.data) throw new Error(res.errors?.map((e) => e.message).join("; ") ?? "Ошибка запроса");
  return res.data;
}

/** Чтение своего профиля — через admin secret: соцблок преподавателя живёт
 * в `teacher`, а select роли TEACHER на коллег ограничен; скоуп задаёт
 * сервер: id берётся из сессии, не из запроса. */
export async function getMyProfile(userId: number): Promise<MyProfile> {
  const data = await must<{
    row: {
      id: number;
      role: string;
      email: string;
      name: string | null;
      avatar: string | null;
      bio: string | null;
      gift_prefs: string | null;
      teacher: {
        name: string | null;
        phone: string | null;
        position: string | null;
        academic_degree: string | null;
        academic_title: string | null;
        office: string | null;
        avatar: string | null;
        bio: string | null;
        gift_prefs: string | null;
      } | null;
    } | null;
  }>(
    await gqlAdmin(
      `query P($id: Int!) {
  row: app_user_by_pk(id: $id) {
    id role email name avatar bio gift_prefs
    teacher { name phone position academic_degree academic_title office avatar bio gift_prefs }
  }
}`,
      { id: userId },
    ),
  );
  if (!data.row) throw new Error("Профиль не найден");
  const r = data.row;
  // соцблок преподавателя живёт в teacher (его видят коллеги), у админа — в app_user
  const social = r.teacher
    ? {
        avatar: r.teacher.avatar ?? r.avatar,
        bio: r.teacher.bio ?? r.bio,
        giftPrefs: r.teacher.gift_prefs ?? r.gift_prefs,
      }
    : { avatar: r.avatar, bio: r.bio, giftPrefs: r.gift_prefs };
  return {
    id: r.id,
    role: r.role,
    email: r.email,
    // ФИО живёт в teacher у преподавателя и в app_user у администратора
    name: r.teacher?.name ?? r.name,
    avatar: social.avatar,
    bio: social.bio,
    giftPrefs: social.giftPrefs,
    // соцблок преподавателя — в teacher (его видят коллеги), у админа — в app_user;
    // наружу отдаём слитно, чтобы не дублировать картинку аватара в ответе
    teacher: r.teacher
      ? {
          phone: r.teacher.phone,
          position: r.teacher.position,
          academicDegree: r.teacher.academic_degree,
          academicTitle: r.teacher.academic_title,
          office: r.teacher.office,
        }
      : null,
  };
}

export interface ProfileInput {
  email?: string;
  /** ФИО: у преподавателя пишется в `teacher.name`, у администратора — в
   * `app_user.name` (у него строки `teacher` нет). */
  name?: string | null;
  bio?: string;
  giftPrefs?: string;
  /** undefined — не менять, null — убрать, строка — data URL изображения */
  avatar?: string | null;
  teacher?: Partial<TeacherProfile>;
}

function checkLength(value: string | null | undefined, max: number, label: string) {
  if (value && value.length > max) throw new Error(`${label}: не больше ${max} символов`);
}

/** Поля профиля преподавателя в camelCase клиента → колонки `teacher`. */
const TEACHER_COLUMNS = {
  phone: "phone",
  position: "position",
  academicDegree: "academic_degree",
  academicTitle: "academic_title",
  office: "office",
} as const;

export async function saveMyProfile(
  userId: number,
  role: Role,
  input: ProfileInput,
  run: Runner = gql,
): Promise<void> {
  const userSet: Record<string, unknown> = {};
  const teacherSet: Record<string, unknown> = {};
  let email: string | null = null;
  if (input.email !== undefined) {
    const prepared = prepareEmail(input.email);
    if ("error" in prepared) throw new Error(prepared.error);
    email = prepared.email;
  }
  if (input.name !== undefined) {
    const name = (input.name ?? "").trim();
    if (name === "") throw new Error("ФИО не может быть пустым — оставьте поле как есть или впишите имя");
    checkLength(name, LIMITS.name, "ФИО");
  }
  checkLength(input.bio, LIMITS.bio, "О себе");
  checkLength(input.giftPrefs, LIMITS.giftPrefs, "Пожелания к подаркам");
  if (input.avatar !== undefined && input.avatar !== null) {
    const decoded = decodeDataUrl(input.avatar);
    if (!decoded) throw new Error("Аватар должен быть изображением");
    if (decoded.bytes.length > MAX_AVATAR_BYTES) throw new Error("Аватар слишком большой — выберите файл поменьше");
  }
  checkLength(input.teacher?.position, LIMITS.position, "Должность");
  checkLength(input.teacher?.academicDegree, LIMITS.academicDegree, "Учёная степень");
  checkLength(input.teacher?.academicTitle, LIMITS.academicTitle, "Учёное звание");
  checkLength(input.teacher?.phone, LIMITS.phone, "Телефон");
  checkLength(input.teacher?.office, LIMITS.office, "Кабинет");

  if (email !== null) {
    // select-права роли не видят чужих строк, занятость почты проверяем на сервере
    const busy = await must<{ items: { id: number }[] }>(
      await gqlAdmin(
        `query E($email: String!, $id: Int!) {
  items: app_user(where: { email: { _eq: $email }, id: { _neq: $id } }, limit: 1) { id }
}`,
        { email, id: userId },
      ),
    );
    if (busy.items.length > 0) throw new Error("Эта почта уже занята другим аккаунтом");
    userSet.email = email;
  }
  // Профиль преподавателя живёт в `teacher`: его читают коллеги, список
  // преподавателей и отчёты. Учётная запись правит только почту — права роли
  // TEACHER на app_user ограничены колонкой email. ФИО администратора, у
  // которого строки `teacher` нет, лежит в app_user.name.
  for (const [key, column] of Object.entries(TEACHER_COLUMNS)) {
    const value = input.teacher?.[key as keyof TeacherProfile];
    if (value !== undefined) teacherSet[column] = value;
  }
  // Аватар — файл на диске, в БД кладётся ссылка /api/avatar/<id>?v=N
  const current = await must<{ row: { avatar: string | null; teacher: { avatar: string | null } | null } | null }>(
    await gqlAdmin(
      `query P($id: Int!) {
  row: app_user_by_pk(id: $id) { avatar teacher { avatar } }
}`,
      { id: userId },
    ),
  );
  const previousAvatar = current.row?.teacher?.avatar ?? current.row?.avatar ?? null;
  let avatarRef: string | null | undefined;
  if (input.avatar === null) {
    avatarRef = null;
    await removeAvatarFile(userId, previousAvatar);
  } else if (input.avatar !== undefined) {
    avatarRef = await saveAvatarFile(userId, input.avatar, previousAvatar);
  }

  if (role === "TEACHER") {
    if (input.name !== undefined) teacherSet.name = (input.name ?? "").trim();
    if (input.bio !== undefined) teacherSet.bio = input.bio;
    if (input.giftPrefs !== undefined) teacherSet.gift_prefs = input.giftPrefs;
    if (avatarRef !== undefined) teacherSet.avatar = avatarRef;
  } else {
    if (input.name !== undefined) userSet.name = (input.name ?? "").trim();
    if (input.bio !== undefined) userSet.bio = input.bio;
    if (input.giftPrefs !== undefined) userSet.gift_prefs = input.giftPrefs;
    if (avatarRef !== undefined) userSet.avatar = avatarRef;
  }

  if (Object.keys(userSet).length > 0) {
    const upd = await run<{ update_app_user: { returning: { id: number }[] } }>(
      `mutation U($id: Int!, $set: app_user_set_input!) {
  update_app_user(where: { id: { _eq: $id } }, _set: $set) { returning { id } }
}`,
      { id: userId, set: userSet },
    );
    if (upd.errors) throw new Error(upd.errors.map((e) => e.message).join("; "));
    if (!upd.data?.update_app_user.returning.length) throw new Error("Профиль не найден");
  }

  if (Object.keys(teacherSet).length > 0) {
    const t = await run<{ update_teacher: { returning: { id: number }[] } }>(
      `mutation T($id: Int!, $set: teacher_set_input!) {
  update_teacher(where: { id: { _eq: $id } }, _set: $set) { returning { id } }
}`,
      { id: userId, set: teacherSet },
    );
    if (t.errors) throw new Error(t.errors.map((e) => e.message).join("; "));
    if (!t.data?.update_teacher.returning.length) throw new Error("Профиль преподавателя не найден");
  }
}
