# Роль DEAN_ADMIN (администратор деканата) — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Третья роль `DEAN_ADMIN` — полный функционал администратора в границах одного деканата (ADR: `docs/adr/001-dean-admin-role.md`).

**Architecture:** Скоуп держит БД: row-level permissions роли `DEAN_ADMIN` в Hasura metadata фильтруют строки по session-переменной `X-Hasura-Deanery-Id` из JWT. Связь «студент → деканат» вводится колонкой `study_group.deanery_id`. BFF меняется минимально: новая роль в типах, гейты страниц, форс деканата там, где запросы идут через admin secret (импорт Excel, создание учёток).

**Tech Stack:** PostgreSQL-миграции (формат `nhost/migrations/<ts>_<name>/{up,down}.sql`), Python-скрипты metadata (urllib), Next.js 15 / React 19, TypeScript.

**Про тесты:** автотестов в проекте нет (README «Текущее состояние», AGENTS.md) и вводить фреймворк в этой задаче не будем — YAGNI. Верификация каждого шага: `pnpm --dir web check` (typecheck + ESLint), выполнение скриптов на стенде и GraphQL-пробы из Задачи 12.

**Стек для ручных шагов должен быть запущен:** `docker compose up -d` (postgres :5432, Hasura :8080, Constellation :8000).

---

## File Structure

| Файл | Действие | Ответственность |
|---|---|---|
| `nhost/migrations/1794000000000_dean_admin_role/up.sql` + `down.sql` | создать | колонки, CHECK роли |
| `scripts/apply_relationships.py` | править | связи `study_group.deanery`, `class.teacher` |
| `web/lib/jwt.ts` | править | `Role`, claim `x-hasura-deanery-id` |
| `web/lib/session.ts` | править | `AuthUser.deaneryId`, загрузка и выпуск |
| `web/app/api/auth/login/route.ts` | править | `deanery_id` в запросе пользователя |
| `scripts/apply_role_permissions.py` | править | блок `DEAN_ADMIN` |
| `web/lib/entities.ts` | править | поле «Деканат» у группы |
| `web/app/(panel)/(admin)/layout.tsx` | править | гейт роли |
| `web/components/SidebarNav.tsx` | править | навигация и ярлык роли |
| `web/app/api/import/schedule/route.ts` | править | допуск роли, деканат |
| `web/lib/import-apply.ts` | править | деканат создаваемым группам |
| `web/components/ImportSchedule.tsx` | править | выбор деканата для ADMIN |
| `web/app/api/entities/[entity]/route.ts` | править | BFF-проверка создания преподавателя |
| `scripts/create_user.py` | править | `--role DEAN_ADMIN --deanery` |
| `scripts/seed_demo_data.py` | править | деканат групп, демо-админы деканатов |
| `CHANGELOG.md`, `README.md` | править | фиксация |
| `nhost/migrations/1794100000000_group_deanery_not_null/{up,down}.sql` | создать (фаза 2) | `NOT NULL` |

Коммиты — в стиле репозитория (`feat(...)`, `docs(...)`), в конце сообщения `Co-Authored-By: Claude Code <noreply@anthropic.com>`.

---

### Task 1: Миграция схемы и relationships

**Files:**
- Create: `nhost/migrations/1794000000000_dean_admin_role/up.sql`
- Create: `nhost/migrations/1794000000000_dean_admin_role/down.sql`
- Modify: `scripts/apply_relationships.py` (список `RELATIONSHIPS`, ~строка 27)

- [ ] **Step 1.1: Создать up.sql**

```sql
-- Роль «администратор деканата» (ADR docs/adr/001-dean-admin-role.md,
-- решения владельца 2026-10-27). Учётка DEAN_ADMIN привязана ровно к одному
-- деканату; группы получают деканат, через который выводятся студенты,
-- дисциплины и занятия деканата. Колонка study_group.deanery_id пока
-- nullable: существующие группы привязываются администратором, затем
-- миграция 1794100000000 ставит NOT NULL.

ALTER TABLE "app_user"
    ADD COLUMN "deanery_id" INTEGER REFERENCES "deanery" ("id");

ALTER TABLE "study_group"
    ADD COLUMN "deanery_id" INTEGER REFERENCES "deanery" ("id");
```

Имя CHECK-ограничения роли зависит от истории переименований таблицы, поэтому
ограничение сначала находится, затем расширяется:

- [ ] **Step 1.2: Найти текущее имя CHECK роли**

```bash
docker exec -i nm-postgres-1 psql -U postgres -d postgres -c \
  "SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint \
   WHERE conrelid = 'app_user'::regclass AND contype = 'c';"
```

Ожидаем строку вида `..._role_check CHECK (role::text = ANY (ARRAY['ADMIN'::character varying, 'TEACHER'::character varying]))` — запишите `conname` (далее `<role_check>`).

- [ ] **Step 1.3: Дописать в up.sql расширение CHECK (используя `<role_check>`)**

```sql
ALTER TABLE "app_user" DROP CONSTRAINT "<role_check>";
ALTER TABLE "app_user"
    ADD CONSTRAINT "app_user_role_check" CHECK (
        "role" IN ('ADMIN', 'TEACHER', 'DEAN_ADMIN')
    );
ALTER TABLE "app_user"
    ADD CONSTRAINT "app_user_deanery_role_chk" CHECK (
        ("role" = 'DEAN_ADMIN' AND "deanery_id" IS NOT NULL)
        OR ("role" <> 'DEAN_ADMIN' AND "deanery_id" IS NULL)
    );
```

- [ ] **Step 1.4: Создать down.sql**

```sql
-- Откат ADR-001. Восстанавливает структуру, но не данные: учётки DEAN_ADMIN
-- удаляются (прецедент — 1793696000000_drop_login_code); группы теряют
-- привязку к деканату.

DELETE FROM "auth_session" WHERE "user_id" IN (SELECT "id" FROM "app_user" WHERE "role" = 'DEAN_ADMIN');
DELETE FROM "app_user" WHERE "role" = 'DEAN_ADMIN';

ALTER TABLE "study_group" DROP COLUMN IF EXISTS "deanery_id";
ALTER TABLE "app_user" DROP CONSTRAINT IF EXISTS "app_user_deanery_role_chk";
ALTER TABLE "app_user" DROP CONSTRAINT IF EXISTS "app_user_role_check";
ALTER TABLE "app_user"
    ADD CONSTRAINT "app_user_role_check" CHECK ("role" IN ('ADMIN', 'TEACHER'));
ALTER TABLE "app_user" DROP COLUMN IF EXISTS "deanery_id";
```

- [ ] **Step 1.5: Применить миграцию на стенде**

```bash
docker exec -i nm-postgres-1 psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
  < nhost/migrations/1794000000000_dean_admin_role/up.sql
```

Ожидаемо: три `ALTER TABLE` без ошибок.

- [ ] **Step 1.6: Добавить relationships в `scripts/apply_relationships.py`**

В список `RELATIONSHIPS` (после строки про `study_group.curator`) добавить:

```python
    # ADR-001: группа принадлежит деканату — фильтры скоупа DEAN_ADMIN
    ("object", "study_group", "deanery", {"foreign_key_constraint_on": "deanery_id"}),
    # ADR-001: назначенный замещающий преподаватель пары — фильтр class.teacher
    ("object", "class", "teacher", {"foreign_key_constraint_on": "teacher_id"}),
```

- [ ] **Step 1.7: Применить relationships и выгрузить metadata**

```bash
python3 scripts/apply_relationships.py
python3 scripts/export_metadata.py
python3 scripts/apply_metadata.py --check
```

Ожидаемо: обе новые связи созданы, `--check` без расхождений.

- [ ] **Step 1.8: Commit**

```bash
git add nhost/migrations/1794000000000_dean_admin_role scripts/apply_relationships.py nhost/metadata
git commit -m "feat(db): dean admin role migration and relationships (ADR-001)"
```

---

### Task 2: JWT — роль и claim деканата

**Files:**
- Modify: `web/lib/jwt.ts:10` (тип Role), `:16-21` (claims), `:40-57` (issue), `:83-90` (verify)

- [ ] **Step 2.1: Расширить тип и claims**

```ts
export type Role = "ADMIN" | "TEACHER" | "DEAN_ADMIN";

export interface AccessTokenClaims {
  sub: string;
  role: Role;
  iat: number;
  exp: number;
  /** Деканат роли DEAN_ADMIN; у ADMIN и TEACHER отсутствует. */
  deaneryId?: number;
}
```

- [ ] **Step 2.2: Передать claim при выпуске**

```ts
/** Выпускает access-токен с hasura-claims для роли пользователя. */
export function issueAccessToken(userId: number, role: Role, deaneryId?: number): string {
  const now = Math.floor(Date.now() / 1000);
  const hasura: Record<string, string> = {
    "x-hasura-default-role": role,
    "x-hasura-allowed-roles": [role],
    "x-hasura-user-id": String(userId),
  };
  if (deaneryId !== undefined) {
    hasura["x-hasura-deanery-id"] = String(deaneryId);
  }
  const payload = {
    sub: String(userId),
    iat: now,
    exp: now + ACCESS_TOKEN_TTL_SEC,
    typ: "access",
    [HASURA_CLAIMS]: hasura,
  };
  const signingInput = `${b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64url(
    JSON.stringify(payload),
  )}`;
  return `${signingInput}.${sign(signingInput)}`;
}
```

- [ ] **Step 2.3: Проверять согласованность при верификации** (заменить блок после `const hasura = ...`)

```ts
  const hasura = claims[HASURA_CLAIMS] as Record<string, unknown> | undefined;
  const role = hasura?.["x-hasura-default-role"];
  if (
    typeof claims.sub !== "string" ||
    (role !== "ADMIN" && role !== "TEACHER" && role !== "DEAN_ADMIN")
  ) {
    return null;
  }

  const deaneryRaw = hasura?.["x-hasura-deanery-id"];
  const deaneryId =
    typeof deaneryRaw === "string" && deaneryRaw !== "" ? Number(deaneryRaw) : undefined;
  // DEAN_ADMIN без деканата и чужая роль с деканатом — повреждённый токен
  if ((role === "DEAN_ADMIN") !== (deaneryId !== undefined)) return null;
  if (deaneryId !== undefined && (!Number.isInteger(deaneryId) || deaneryId <= 0)) return null;

  return { sub: claims.sub, role, iat: Number(claims.iat) || now, exp: claims.exp, deaneryId };
```

- [ ] **Step 2.4: Проверить типы**

```bash
pnpm --dir web typecheck
```

Ожидаемо: без ошибок (если TS ругнётся на места, где `Role` используется в `switch`/`Record` без DEAN_ADMIN — это поправят Задачи 6 и 8; временно допустимо только отсутствие новых ошибок в `jwt.ts`).

- [ ] **Step 2.5: Commit**

```bash
git add web/lib/jwt.ts
git commit -m "feat(auth): DEAN_ADMIN role and x-hasura-deanery-id claim"
```

---

### Task 3: Сессия — deaneryId в AuthUser и login

**Files:**
- Modify: `web/lib/session.ts:20-28` (AuthUser), `:103` (startSession), `:158-188` (loadUser)
- Modify: `web/app/api/auth/login/route.ts` (FIND_USER ~:13, UserRow ~:29, сборка AuthUser ~:108)

- [ ] **Step 3.1: AuthUser и startSession (session.ts)**

```ts
export interface AuthUser {
  id: number;
  email: string;
  role: Role;
  name: string | null;
  /** Деканет роли DEAN_ADMIN (ADR-001); у остальных ролей отсутствует. */
  deaneryId?: number;
  /** аватар профиля: у преподавателя из `teacher`, у остальных из `app_user`.
   * Необязателен — часть мест входа собирает AuthUser без запроса аватара. */
  avatar?: string | null;
}
```

В `startSession` (строка 103):

```ts
  await writeCookies(issueAccessToken(user.id, user.role, user.deaneryId), token);
```

- [ ] **Step 3.2: loadUser (session.ts)** — добавить колонку в запрос и маппинг

```ts
    `query User($id: Int!) {
      app_user(where: { id: { _eq: $id } }, limit: 1) {
        id email role avatar name deanery_id
        teacher { name avatar }
      }
    }`,
```

и в тип ответа — `deanery_id: number | null;`, в возврате:

```ts
  return {
    id: row.id,
    email: row.email,
    role: row.role as Role,
    deaneryId: row.deanery_id ?? undefined,
    // ФИО преподавателя живёт в teacher, администратора — в app_user.name
    name: row.teacher?.name ?? row.name,
    avatar: row.teacher?.avatar ?? row.avatar ?? null,
  };
```

- [ ] **Step 3.3: login route** — в `FIND_USER` добавить `deanery_id` рядом с `role`, в `UserRow` — `deanery_id: number | null;`, в сборку `AuthUser` — `deaneryId: row.deanery_id ?? undefined,`.

Маршрут `/api/auth/access-key` не трогаем: он выпускает только `TEACHER` (`role: "TEACHER"`).

- [ ] **Step 3.4: Проверка и commit**

```bash
pnpm --dir web check
git add web/lib/session.ts web/app/api/auth/login/route.ts
git commit -m "feat(auth): carry deanery id in session and login"
```

---

### Task 4: Права роли DEAN_ADMIN

**Files:**
- Modify: `scripts/apply_role_permissions.py` (новый блок после `TEACHER_WRITE`, ~строка 133; `role_rules` в `main()` ~:161)

- [ ] **Step 4.1: Добавить блок DEAN_ADMIN** (полный код, вставить после правил `support_ticket` для TEACHER, до `RETIRED_ROLES`)

```python
# ---------- DEAN_ADMIN (ADR docs/adr/001-dean-admin-role.md) ----------

# Администратор деканата: полный функционал ADMIN в границах одного деканата
# (решение владельца 2026-10-27). Деканат приходит JWT-claim'ом
# x-hasura-deanery-id. Обозначения:
#   DE — свой деканат;  TD — «свой преподаватель» (кафедра в деканате);
#   GD — «свой студент» (группа в деканате);  SGD — отметка своего студента.
# Чтение шире записи: сквозные занятия (чужой преподаватель у группы
# деканата) видны и правятся, но учётки/ключи чужих преподавателей
# недоступны.

DE = {"_eq": "X-Hasura-Deanery-Id"}
TD = {"department": {"deanery_id": DE}}
GD = {"group": {"deanery_id": DE}}
SGD = {"student": GD}
# занятие связано с деканатом через группу дисциплины, владельца дисциплины
# или назначенного замещающего (class.teacher_id). Ветка замещающего —
# {"teacher": TD}: голый TD на class искал бы несуществующую связь
# class.department (поймано при применении 2026-10-28).
CLS = {
    "_or": [{"discipline": GD}, {"teacher": TD}, {"discipline": {"teacher": TD}}],
}

DEAN_ADMIN = [
    ("deanery", "select", {"id": DE}),
    ("department", "select", {"deanery_id": DE}),
    ("study_group", "select", {"deanery_id": DE}),
    ("student", "select", GD),
    # свои преподаватели + сквозные: кто ведёт занятия у групп деканата
    ("teacher", "select", {"_or": [TD, {"disciplines": GD}]}),
    # учётки: своя и своих преподавателей; password_hash не отдаём
    ("app_user", "select", {"_or": [{"id": ME}, {"teacher": TD}]},
     ["id", "email", "role", "name", "avatar", "bio", "gift_prefs"]),
    ("teacher_login_key", "select", {"teacher": TD}),
    ("device", "select", {"teacher": TD}),
    ("device_invitation", "select", {"teacher": TD}),
    ("discipline", "select", {"_or": [GD, {"teacher": TD}]}),
    ("class", "select", CLS),
    # полные отчёты: все отметки студентов деканата
    ("status", "select", SGD),
    ("support_ticket", "select", {"_or": [{"user_id": ME}, {"user": {"teacher": TD}}]}),
    # журнал действий — только собственные записи
    ("audit_log", "select", {"actor_id": ME}),
]

DEAN_ADMIN_WRITE = [
    # структура и контингент своего деканата
    ("department", "insert", {"deanery_id": DE}),
    ("department", "update", {"deanery_id": DE}),
    ("department", "delete", {"deanery_id": DE}),
    ("study_group", "insert", {"deanery_id": DE}),
    ("study_group", "update", {"deanery_id": DE}),
    ("study_group", "delete", {"deanery_id": DE}),
    ("student", "insert", GD),
    ("student", "update", GD),
    ("student", "delete", GD),
    # преподаватели и их учётки — только своих; создаваемая учётка обязана
    # быть TEACHER (check по колонке role), ADMIN с деканата не выдается
    ("teacher", "insert", TD),
    ("teacher", "update", TD),
    ("teacher", "delete", TD),
    ("app_user", "insert", {"_and": [{"role": {"_eq": "TEACHER"}}, {"teacher": TD}]},
     ["email", "password_hash", "password_temporary", "role", "name", "avatar", "bio", "gift_prefs"]),
    ("app_user", "update", {"_or": [{"id": ME}, {"teacher": TD}]}, ["email"]),
    ("teacher_login_key", "insert", {"teacher": TD}),
    ("teacher_login_key", "update", {"teacher": TD}),
    ("teacher_login_key", "delete", {"teacher": TD}),
    # учебный процесс в границах чтения
    ("discipline", "insert", {"_or": [GD, {"teacher": TD}]}),
    ("discipline", "update", {"_or": [GD, {"teacher": TD}]}),
    ("discipline", "delete", {"_or": [GD, {"teacher": TD}]}),
    ("class", "insert", CLS),
    ("class", "update", CLS),
    ("class", "delete", CLS),
    ("status", "insert", SGD),
    ("status", "update", SGD),
    ("status", "delete", SGD),
    # тикеты: создать свой, ответить пользователям своего деканата
    ("support_ticket", "insert", {"user_id": ME}, ["user_id", "subject", "body"]),
    ("support_ticket", "update", {"_or": [{"user_id": ME}, {"user": {"teacher": TD}}]}),
]
```

- [ ] **Step 4.2: Включить роль в `main()`**

```python
    role_rules = {
        "TEACHER": TEACHER + TEACHER_WRITE,
        "DEAN_ADMIN": DEAN_ADMIN + DEAN_ADMIN_WRITE,
    }
```

(Чистка старых прав перед созданием уже есть в `main()` — она сработает и для новой роли.)

- [ ] **Step 4.3: Применить и выгрузить metadata**

```bash
python3 scripts/apply_role_permissions.py
python3 scripts/export_metadata.py
python3 scripts/apply_metadata.py --check
```

Ожидаемо: в выводе «created permissions:» появился блок `DEAN_ADMIN: ...` (~45 строк).

- [ ] **Step 4.4: Commit**

```bash
git add scripts/apply_role_permissions.py nhost/metadata
git commit -m "feat(permissions): DEAN_ADMIN row-level scope (ADR-001)"
```

---

### Task 5: Поле «Деканат» у группы

**Files:**
- Modify: `web/lib/entities.ts` — конфигурация `group` (поля ~:121-137, фильтры ~:138-147)

- [ ] **Step 5.1: Добавить поле и фильтр**

В `fields` конфигурации `group` (после `year`, перед `curator_id`):

```ts
      {
        name: "deanery_id",
        label: "Деканат",
        type: "select",
        refEntity: "deanery",
        required: true,
      },
```

В `filters` той же конфигурации:

```ts
      { name: "deanery_id", label: "Деканат", refEntity: "deanery" },
```

Справочник вариантов приходит через `/api/entities/deanery` от роли пользователя: у `DEAN_ADMIN` список автоматически содержит только его деканат (permissions), у `ADMIN` — все.

- [ ] **Step 5.2: Проверка и commit**

```bash
pnpm --dir web check
git add web/lib/entities.ts
git commit -m "feat(ui): deanery field on study group entity"
```

---

### Task 6: Гейты роли и навигация

**Files:**
- Modify: `web/app/(panel)/(admin)/layout.tsx:9-15`
- Modify: `web/components/SidebarNav.tsx:117-152` (`ROLE_LABEL`, `visibleGroups`)

- [ ] **Step 6.1: Admin layout**

```tsx
import { redirect } from "next/navigation";

import { requireSession } from "@/lib/require-session";

// Управление данными доступно администраторам (AGENTS.md, «Роли и доступ»):
// глобальному ADMIN и администратору деканата DEAN_ADMIN (ADR-001) — его
// границы держат permissions роли в Hasura metadata, клиентский обход
// доступа к чужим данным не даёт.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  if (!session) return null;
  if (session.role !== "ADMIN" && session.role !== "DEAN_ADMIN") {
    // Преподавателю вместо отказа показываем его рабочее место.
    redirect(session.role === "TEACHER" ? "/workspace" : "/forbidden");
  }
  return <>{children}</>;
}
```

- [ ] **Step 6.2: SidebarNav — ярлык роли**

```tsx
const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "панель администратора",
  TEACHER: "кабинет преподавателя",
  DEAN_ADMIN: "администратор деканата",
};
```

- [ ] **Step 6.3: SidebarNav — ветка DEAN_ADMIN**

Существующую ADMIN-ветку `visibleGroups` вынести в функцию `adminGroups()` (тело — как есть), а `visibleGroups` переписать:

```tsx
/** Пункты, доступные преподавателю: администратору показываем все. */
function adminGroups(): NavGroup[] {
  // …текущее тело ветки role === "ADMIN" без изменений…
}

function visibleGroups(role: Role): NavGroup[] {
  if (role === "ADMIN") {
    return adminGroups();
  }
  if (role === "DEAN_ADMIN") {
    // как у ADMIN, но управление деканатами — глобальная структура (ADR-001);
    // «Кафедры» остаются: permissions скоупят их своим деканатом
    return adminGroups()
      .map((g) => ({ ...g, items: g.items.filter((i) => i.href !== "/deaneries") }))
      .filter((g) => g.items.length > 0);
  }
  if (role === "TEACHER") {
    return NAV.filter((g) => g.title !== "Данные" && g.title !== "Доступ" && g.title !== "Система");
  }
  // студенту — база знаний и проверка связи
  return NAV.filter((g) => g.title === "Помощь" || g.title === "Система").map((g) =>
    g.title === "Помощь"
      ? { ...g, items: g.items.filter((i) => i.href !== "/help/ticket") }
      : g,
  );
}
```

- [ ] **Step 6.4: Проверка и commit**

```bash
pnpm --dir web check
git add "web/app/(panel)/(admin)/layout.tsx" web/components/SidebarNav.tsx
git commit -m "feat(ui): admit DEAN_ADMIN to admin panel, scoped nav"
```

---

### Task 7: Создание учёток — BFF-проверка скоупа

**Files:**
- Modify: `web/app/api/entities/[entity]/route.ts` (ветка создания `teacher`)

Импорт и `import-apply.ts` создают строки через admin secret — permissions там не работают, граница проверяется кодом (это же относится к созданию учётки преподавателя, если оно идёт через `gqlAdmin`).

- [ ] **Step 7.1: Определить путь создания**

```bash
grep -n "gqlAdmin\|insert_app_user\|insert_teacher" "web/app/api/entities/[entity]/route.ts" web/lib/entities-*.ts 2>/dev/null
```

- [ ] **Step 7.2: Если создание идёт через gql() от роли** — permissions Task 4 уже ограничивают; изменений не нужно, зафиксируйте это в коммите документации (Task 11).

Если через `gqlAdmin` — в ветку создания `teacher` добавить проверку (код ниже), сразу после разбора тела и до мутаций:

```ts
import { getSession } from "@/lib/session";

// ADR-001: DEAN_ADMIN создаёт преподавателей только своего деканата —
// мутация идёт от admin secret, границу проверяет BFF.
const session = await getSession();
if (session?.role === "DEAN_ADMIN") {
  const res = await gqlAdmin<{ department: { deanery_id: number }[] }>(
    `query D($id: Int!) { department(where: { id: { _eq: $id } }, limit: 1) { deanery_id } }`,
    { id: Number(body.department_id) },
  );
  const dep = res.data?.department[0];
  if (!dep || dep.deanery_id !== session.deaneryId) {
    return badRequest("Кафедра вне вашего деканата");
  }
}
```

(`badRequest` — существующий помощник маршрута; имя сверить по файлу.)

- [ ] **Step 7.3: Проверка и commit**

```bash
pnpm --dir web check
git add "web/app/api/entities/[entity]/route.ts"
git commit -m "feat(api): scope teacher account creation for DEAN_ADMIN"
```

---

### Task 8: Импорт Excel — деканат группам

**Files:**
- Modify: `web/app/api/import/schedule/route.ts:13-14` (гейт), передача деканата
- Modify: `web/lib/import-apply.ts:231-241` (создание группы)
- Modify: `web/components/ImportSchedule.tsx` (выбор деканата для ADMIN)

- [ ] **Step 8.1: Гейт маршрута**

```ts
const session = await getSession();
if (!session || (session.role !== "ADMIN" && session.role !== "DEAN_ADMIN")) {
  // …существующий отказ…
}
```

- [ ] **Step 8.2: Деканат в запросе применения**

В обработчике `action: "apply"` (и рядом с preview) определить деканат и передать в `import-apply`:

```ts
// ADR-001: создаваемые группы привязываются к деканату. DEAN_ADMIN — только
// свой (значению из файла доверять нельзя), ADMIN выбирает в UI.
const deaneryId =
  session.role === "DEAN_ADMIN"
    ? session.deaneryId
    : Number(form.get("deaneryId"));
if (!deaneryId || !Number.isInteger(deaneryId)) {
  return badRequest("Укажите деканат для создаваемых групп");
}
```

(имя помощника отказа и способ чтения тела сверить по файлу; `import-apply` получает `deaneryId` параметром).

- [ ] **Step 8.3: Мутация создания группы (import-apply.ts:231-241)**

```ts
      const res = await gqlAdmin<{ row: Row }>(
        `mutation I($name: String!, $year: Int!, $deanery: Int!) {
  row: insert_study_group_one(object: { name: $name, year: $year, deanery_id: $deanery }) { id name }
}`,
        { name: c.group_name, year, deanery: deaneryId },
      );
```

Сигнатура функции применения меняется: добавить параметр `deaneryId: number` и передать его с места вызова в маршруте.

- [ ] **Step 8.4: Выбор деканата в ImportSchedule.tsx (для ADMIN)**

Сверить формат ответа `GET /api/entities/[entity]`:

```bash
grep -n "NextResponse.json\|rows" "web/app/api/entities/[entity]/route.ts" | head
```

Добавить состояние и селектор (шаблон; имена полей приведите к формату ответа):

```tsx
const [deaneries, setDeaneries] = useState<{ id: number; name: string }[]>([]);
const [deaneryId, setDeaneryId] = useState("");

useEffect(() => {
  void (async () => {
    const res = await fetch("/api/entities/deanery");
    const data = await res.json();
    setDeaneries(data.rows ?? []);
  })();
}, []);
```

Селектор рисуется всегда (для `DEAN_ADMIN` сервер перезапишет значение своим деканатом, но единый UI проще); выбранный `deaneryId` добавляется в `FormData` обоих запросов (`upload` и `apply`):

```tsx
form.append("deaneryId", deaneryId);
```

- [ ] **Step 8.5: Проверка и commit**

```bash
pnpm --dir web check
git add web/app/api/import/schedule/route.ts web/lib/import-apply.ts web/components/ImportSchedule.tsx
git commit -m "feat(import): assign deanery to imported groups (ADR-001)"
```

---

### Task 9: create_user.py

**Files:**
- Modify: `scripts/create_user.py` (аргументы, мутация вставки)

- [ ] **Step 9.1: Аргументы**

```python
parser.add_argument("--role", choices=["ADMIN", "TEACHER", "DEAN_ADMIN"], default="TEACHER")
parser.add_argument("--deanery", help="деканат роли DEAN_ADMIN: id или точное имя")
```

После разбора:

```python
if args.role == "DEAN_ADMIN" and not args.deanery:
    parser.error("для роли DEAN_ADMIN укажите --deanery (id или имя)")
```

- [ ] **Step 9.2: Разрешение имени в id** (справочник берётся тем же GraphQL-запросом, что и проверки существования пользователя в скрипте; приведите мутацию к виду):

```python
deanery_id = None
if args.role == "DEAN_ADMIN":
    key = args.deanery.strip()
    where = "{ id: { _eq: %d } }" % int(key) if key.isdigit() else '{ name: { _eq: "%s" } }' % key
    rows = gql('query { deanery(where: %s, limit: 1) { id name } }' % where)
    if not rows:
        raise SystemExit("деканат не найден: " + args.deanery)
    deanery_id = rows[0]["id"]
```

(`gql` — существующий в скрипте способ запроса; сверить имя функции.)

- [ ] **Step 9.3: Мутация вставки**

```graphql
mutation ($email: String!, $hash: String!, $role: String!, $deanery: Int) {
  insert_app_user(objects: [{ email: $email, password_hash: $hash, role: $role, deanery_id: $deanery }]) {
    returning { id }
  }
}
```

с переменной `{"deanery": deanery_id}` (для ADMIN/TEACHER — `None`).

- [ ] **Step 9.4: Проверка и commit**

```bash
python3 scripts/create_user.py --email deanprobe --role DEAN_ADMIN --deanery 1 --dry-run 2>/dev/null || true
# если --dry-run нет — прогнать на стенде с реальным созданием, затем удалить строку через psql
git add scripts/create_user.py
git commit -m "feat(scripts): create DEAN_ADMIN accounts"
```

---

### Task 10: Демо-данные

**Files:**
- Modify: `scripts/seed_demo_data.py` (`GROUPS` ~:75, `insert_group` ~:269-276, `create_user` ~:198-214, создание админов)

- [ ] **Step 10.1: Деканат у групп**

Каждому словарю в `GROUPS` добавить ключ `"deanery": <индекс>` (распределить по деканатам; в `DEANERIES` их ≥ 2). `insert_group` принимает и передаёт деканат:

```python
def insert_group(api: Api, name: str, year: int, deanery_id: int) -> int:
    data = api.call(
        """mutation ($name: String!, $year: Int!, $d: Int!) {
             insert_study_group(objects: [{ name: $name, year: $year, deanery_id: $d }]) {
               returning { id }
             }
           }""",
        {"name": name, "year": year, "d": deanery_id},
    )
    return data["insert_study_group"]["returning"][0]["id"]
```

Место вызова: `insert_group(api, g["name"], g["year"], dean_ids[g["deanery"]])`.

- [ ] **Step 10.2: create_user с деканатом**

```python
def create_user(api: Api, email: str, role: str, password_hash: str, deanery_id: int | None = None) -> int:
    data = api.call(
        """mutation ($email: String!, $hash: String!, $role: String!, $d: Int) {
             insert_app_user(objects: [{ email: $email, password_hash: $hash, role: $role, deanery_id: $d }]) {
               returning { id }
             }
           }""",
        {"email": email, "hash": password_hash, "role": role, "d": deanery_id},
    )
    return data["insert_app_user"]["returning"][0]["id"]
```

- [ ] **Step 10.3: Демо-админ деканата**

Рядом с созданием глобального админа (защита от дублей — по образцу существующих проверок `rows_named`):

```python
for i, dean_id in enumerate(dean_ids, start=1):
    email = f"dean{i}"
    if not api.rows_named("app_user", [f"{email}@{EMAIL_DOMAIN}"]):
        insert_admin_dean(api, email, password_hash, dean_id)


def insert_admin_dean(api: Api, email: str, password_hash: str, deanery_id: int) -> int:
    return create_user(api, email, "DEAN_ADMIN", password_hash, deanery_id)
```

(`EMAIL_DOMAIN` — существующая константа скрипта; сверить имя.)

- [ ] **Step 10.4: Пересоздать стенд и проверить**

```bash
python3 scripts/seed_demo_data.py --reset --password demo
docker exec -i nm-postgres-1 psql -U postgres -d postgres -c \
  "SELECT email, role, deanery_id FROM app_user WHERE role = 'DEAN_ADMIN';"
```

Ожидаемо: по одному `DEAN_ADMIN` на каждый деканат; у всех `study_group` заполнен `deanery_id`:

```bash
docker exec -i nm-postgres-1 psql -U postgres -d postgres -c \
  "SELECT count(*) FILTER (WHERE deanery_id IS NULL) AS nulls, count(*) FROM study_group;"
```

Ожидаемо: `nulls = 0`.

- [ ] **Step 10.5: Commit**

```bash
git add scripts/seed_demo_data.py
git commit -m "feat(seed): deanery-scoped demo data with dean admins"
```

---

### Task 11: Документация

**Files:**
- Modify: `CHANGELOG.md` (новая версия `1.61.0` по формату файла)
- Modify: `README.md` (раздел «Авторизация»: перечень ролей и границы `DEAN_ADMIN`)

- [ ] **Step 11.1: CHANGELOG 1.61.0** — раздел «Добавлено»: роль DEAN_ADMIN со ссылками на ADR-001 и решения владельца 2026-10-27 (формат — как у записи 1.60.0: суть, границы прав, что проверено). Поднять `version` в `web/package.json` до `1.61.0`.

- [ ] **Step 11.2: README** — в «Авторизации» после абзаца про страницы администрирования добавить:

```markdown
Роль `DEAN_ADMIN` — администратор одного деканата (ADR
`docs/adr/001-dean-admin-role.md`): те же страницы, что у `ADMIN`, но
permissions роли пропускают только его деканат (группы и студентов — по
`study_group.deanery_id`, преподавателей — по кафедре, сквозные занятия —
по группам деканата). Учётка создаётся скриптом
`python3 scripts/create_user.py --email <имя> --role DEAN_ADMIN --deanery <id|имя>`.
```

- [ ] **Step 11.3: Commit**

```bash
git add CHANGELOG.md README.md web/package.json
git commit -m "docs: DEAN_ADMIN role in changelog and readme"
```

---

### Task 12: Проверка скоупа на стенде

**Files:** — (только проверки; ничего не коммитится, кроме фиксации результата в CHANGELOG из Task 11, если найдено расхождение)

- [ ] **Step 12.1: Выпустить JWT декана и посчитать группы**

```bash
source .env 2>/dev/null || true
TOKEN=$(node -e '
const c = require("crypto");
const secret = process.env.JWT_SECRET;
const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const h = b({ alg: "HS256", typ: "JWT" });
// id подставьте из Step 10.4
const p = b({ sub: process.argv[1], iat: now, exp: now + 600, typ: "access",
  "https://hasura.io/jwt/claims": {
    "x-hasura-default-role": "DEAN_ADMIN",
    "x-hasura-allowed-roles": ["DEAN_ADMIN"],
    "x-hasura-user-id": process.argv[1],
    "x-hasura-deanery-id": process.argv[2] } });
console.log(`${h}.${p}.${c.createHmac("sha256", secret).update(`${h}.${p}`).digest("base64url")}`);
' <ID_ДЕКАНА> <ID_ДЕКАНATA_1>)
curl -s localhost:8000/v1/graphql -H "Authorization: Bearer $TOKEN" \
  -d '{"query":"{ study_group_aggregate { aggregate { count } } }"}'
```

Ожидаемо: счётчик равен числу групп первого деканата из Step 10.4, не общему числу.

- [ ] **Step 12.2: Сквозная видимость**

Тем же токеном запросить занятия (`class` с `discipline { group { deanery_id } }`) — присутствуют пары дисциплин групп деканата независимо от кафедры преподавателя.

- [ ] **Step 12.3: UI-прогон**

Войти в веб-клиент учёткой `dean1@vsu.by` (пароль демо-данных): списки «Студенты», «Группы», «Преподаватели», «Ключи входа» показывают только свой деканат; пункта «Деканаты» в навигации нет; «Импорт» создаёт группы своего деканата; журнал действий пуст от чужих записей. Войти глобальным `ADMIN` — поведение прежнее.

- [ ] **Step 12.4: Регресс TEACHER**

Войти преподавателем: отчёт «Студенты» показывает все группы (ТЗ P2.2), отметки ставятся по своим занятия — не изменилось.

- [ ] **Step 12.5: Финальная сборка**

```bash
pnpm --dir web check
python3 scripts/apply_metadata.py --check
```

Обе — без замечаний. Если все шаги зелёные — задача закрыта; расхождения фиксируются исправлением и записью в CHANGELOG.

---

### Task 13 (фаза 2, отдельным PR после привязки групп на всех стендах): NOT NULL

**Files:**
- Create: `nhost/migrations/1794100000000_group_deanery_not_null/up.sql`
- Create: `nhost/migrations/1794100000000_group_deanery_not_null/down.sql`

- [ ] **Step 13.1: up.sql**

```sql
-- Фаза 2 ADR-001: после привязки существующих групп деканат обязателен.
ALTER TABLE "study_group"
    ALTER COLUMN "deanery_id" SET NOT NULL;
```

- [ ] **Step 13.2: down.sql**

```sql
ALTER TABLE "study_group"
    ALTER COLUMN "deanery_id" DROP NOT NULL;
```

- [ ] **Step 13.3: Применить, выгрузить metadata, коммит**

```bash
docker exec -i nm-postgres-1 psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
  < nhost/migrations/1794100000000_group_deanery_not_null/up.sql
python3 scripts/export_metadata.py
git add nhost/migrations/1794100000000_group_deanery_not_null nhost/metadata
git commit -m "feat(db): study_group.deanery_id NOT NULL (ADR-001 phase 2)"
```

---

## Self-Review

- **Покрытие спеки (ADR-001):** модель (§1 — Task 1), токен (§2 — Task 2-3), права (§3 — Task 4 + BFF-проверки Task 7-8 для admin-secret путей), веб-слой (§4 — Task 5-6, 8), операции (§5 — Task 9-10), план перехода (§6 — фазы в Task 1 и 13), чек-лист (§7 — Task 12), документация (Task 11). Пропусков нет.
- **Placeholder-скан:** Step 6.3 и 8.2-8.4 содержат «сверить по файлу» для имён, которые нельзя узнать до открытия файла исполнителем (имя помощника `badRequest`, формат ответа entities, способ чтения тела) — это шаги-инструкции с командой проверки, а не пробелы логики; сам код приведён полностью.
- **Консистентность имён:** `deaneryId` (camelCase в TS) против `deanery_id` (snake_case в GraphQL/SQL) — всюду согласовано с точкой перехода в маппингах Task 3; шорткаты `DE/TD/GD/SGD/CLS` определены один раз в Task 4; в Task 5 `refEntity: "deanery"` соответствует `EntityKey` из `entities.ts:4`.
