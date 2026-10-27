# ADR 001: Роль «администратор деканата» (`DEAN_ADMIN`)

- **Статус:** принят (владелец, 2026-10-27)
- **Решения владельца 2026-10-27:** один деканат на администратора; полный
  функционал `ADMIN` в рамках своего деканата; видимость — «всё, что связано
  с деканатом» (включая сквозные занятия чужих преподавателей у групп
  деканата); реализация — третья роль со скоупом в Hasura permissions.

## Контекст

Сейчас в системе две роли: `ADMIN` (глобальный) и `TEACHER`. У каждого
деканата должны появиться свои администраторы, обслуживающие преподавателей,
группы и студентов **только своего деканата**.

Существующая модель данных этого не позволяет:

- `app_user.role` — `CHECK (role IN ('ADMIN','TEACHER'))`, привязки учётки
  к деканату нет;
- преподаватель связан с деканатом только цепочкой
  `teacher → department → deanery`;
- `student → study_group`, но у `study_group` **нет связи с деканатом** —
  «студенты этого деканата» из схемы невыводимы. Это главная дыра, которую
  закрывает данный ADR.

Права в проекте реализованы row-level permissions в Hasura metadata
(`scripts/apply_role_permissions.py` — `TEACHER`,
`scripts/apply_admin_permissions.py` — `ADMIN`); роль приходит в
Constellation из access-токена (`x-hasura-default-role`,
`x-hasura-user-id`), запросы BFF идут от имени пользователя (`web/lib/graphql.ts`,
`gql()`). Роль `STUDENT` отсутствует: студенты учётных записей не имеют
(решение владельца 2026-10-15).

## Рассмотренные альтернативы

| Вариант | Почему отвергнут |
|---|---|
| Скоуп в BFF-обработчиках (роль в схеме, фильтры в каждом route) | Фильтр нужно не забыть в каждом из ~15 обработчиков; один пропуск = утечка всех данных. Логика расползается по коду. |
| Postgres RLS для всех ролей | Самая железная изоляция, но пересборка всей модели прав трёх ролей и золотой цепочки `deploy_stand.py`; не соразмерно задаче. |

Выбран вариант «третья роль + permissions» — он продолжает архитектуру
проекта: скоуп держит БД, BFF и UI меняются минимально.

## Решение

### 1. Модель данных

Миграция `1794xxxxxxxx_dean_admin_role` (очередной свободный timestamp по
образцу существующих, старше `1793868800000_class_teacher_substitution`):

```sql
ALTER TABLE app_user
    ADD COLUMN "deanery_id" INTEGER REFERENCES deanery ("id");

-- CHECK(role) расширяется до ('ADMIN', 'TEACHER', 'DEAN_ADMIN') и добавляется
-- согласованность: DEAN_ADMIN <=> deanery_id NOT NULL, у остальных NULL
ALTER TABLE app_user
    ADD CONSTRAINT app_user_deanery_role_chk CHECK (
        (role = 'DEAN_ADMIN' AND deanery_id IS NOT NULL)
        OR (role <> 'DEAN_ADMIN' AND deanery_id IS NULL)
    );

ALTER TABLE study_group
    ADD COLUMN "deanery_id" INTEGER REFERENCES deanery ("id");
```

Выводимые границы скоупа (без денормализации):

- студент → `study_group.deanery_id`;
- преподаватель «свой» → `department.deanery_id`;
- занятие/дисциплина связаны с деканатом через группу **и** через
  преподавателя (включая назначенного замещающего, `class.teacher_id`).

`study_group.deanery_id` вводится в две фазы (см. «План перехода»):
сначала nullable, после привязки существующих групп — `NOT NULL`.

### 2. Токен и сессия

- `web/lib/jwt.ts`: `Role = "ADMIN" | "TEACHER" | "DEAN_ADMIN"`;
  `issueAccessToken` получает `deaneryId` и для `DEAN_ADMIN` кладёт claim
  `x-hasura-deanery-id` (по образцу `x-hasura-user-id`); `verifyAccessToken`
  проверяет согласованность роли и claim.
- `Session` несёт `deaneryId` (`web/lib/session.ts`).
- Constellation прокидывает claim в session variable `X-Hasura-Deanery-Id` —
  проверить на стенде при первом запуске (стандартное поведение
  Hasura-совместимых JWT).

### 3. Права (`apply_role_permissions.py`, блок `DEAN_ADMIN`)

Обозначения: `ME = {"_eq": "X-Hasura-User-Id"}`,
`DE = {"_eq": "X-Hasura-Deanery-Id"}`, `TD = {"department": {"deanery_id": DE}}`
(«свой преподаватель»), `GD = {"group": {"deanery_id": DE}}` («свой студент»),
`SGD = {"student": GD}` («отметка своего студента» — у `status` нет прямой
связи с группой).

#### Чтение

| Таблица | Фильтр |
|---|---|
| `deanery` | `{id: DE}` — только свой |
| `department` | `{deanery_id: DE}` |
| `study_group` | `{deanery_id: DE}` |
| `student` | `GD` |
| `teacher` | `{"_or": [TD, {"disciplines": {"group": {"deanery_id": DE}}}]}` — свои + сквозные (кто ведёт занятия у групп деканата) |
| `app_user` | `{"_or": [{id: ME}, {"teacher": TD}]}`; колонки без `password_hash` |
| `teacher_login_key` | `{"teacher": TD}` |
| `device`, `device_invitation`, `device_nonce` | по своим преподавателям (`{"teacher": TD}` / по устройству преподавателя) |
| `discipline` | `{"_or": [GD, {"teacher": TD}]}` — дисциплины групп деканата + дисциплины своих преподавателей |
| `class` | `{"_or": [{"discipline": GD}, {"teacher": TD}, {"discipline": {"teacher": TD}}]}` — включая назначенных замещающих |
| `status` | `SGD` — все отметки студентов деканата (полные отчёты) |
| `support_ticket` | `{"_or": [{user_id: ME}, {"user": {"teacher": TD}}]}` |
| `audit_log` | только записи собственных действий (фильтр по колонке субъекта) |
| `auth_session` | нет доступа (остаётся у BFF через admin secret) |

#### Запись

| Таблица | Граница |
|---|---|
| `department` | CRUD `{deanery_id: DE}` — кафедрами своего деканата управляет |
| `study_group` | CRUD `{deanery_id: DE}` |
| `student` | CRUD `GD` |
| `teacher` | CRUD `TD` (insert-check: кафедра создаваемого — своего деканата) |
| `app_user` | учётки своих преподавателей (`{"teacher": TD}`) + своя строка (`{id: ME}`, колонка `email`); `password_hash` — только через BFF-роуты, прямой записи нет |
| `teacher_login_key` | выдача/отзыв `{"teacher": TD}` |
| `discipline`, `class` | в границах чтения |
| `status` | `SGD` (правка ведомостей студентов деканата) |
| `support_ticket` | ответ пользователям своего деканата; создавать свои — как у `TEACHER` |

Права `TEACHER` (широкое чтение по ТЗ P2.2) и `ADMIN` не меняются.

Для новых фильтров нужны relationships в metadata (например,
`teacher.disciplines`, `device.teacher`): проверить `scripts/apply_relationships.py`
и добавить недостающие перед применением прав.

### 4. Веб-слой и UI

- Админ-страницы (`/`, `/teachers`, `/students`, `/groups`, `/disciplines`,
  `/classes`, `/access-keys`, `/admin/import`) —
  `requireRole([ADMIN, DEAN_ADMIN])`; `/workspace` остаётся
  `[TEACHER, ADMIN]` (у `DEAN_ADMIN` нет строки `teacher`).
- BFF-обработчики практически не меняются: скоуп обеспечивает БД.
  Точечные изменения: создание учётки `DEAN_ADMIN` (роль + деканат);
  обязательность `deanery_id` для групп; при импорте Excel создаваемые
  группы принудительно получают деканат администратора (значение из сессии,
  файлу не доверяем).
- Навигация: `DEAN_ADMIN` видит рабочие разделы CRM; глобальные разделы
  (управление деканатами, системный обзор и виджеты `/api/system`) — только
  `ADMIN`. «Обзор» `DEAN_ADMIN` — те же плитки, скоупнутые его ролью.
- Мобильный клиент не затрагивается (роль `TEACHER`).

### 5. Операции

- `scripts/create_user.py`: `--role DEAN_ADMIN --deanery <id|имя>`.
- `scripts/seed_demo_data.py`: группы создаются с деканатом; заводится
  демо-администратор деканата на каждый деканат.
- Золотая цепочка `deploy_stand.py` не меняется: применённые скрипты прав
  и `export_metadata.py` уже входят в неё.

### 6. План перехода

1. Миграция `dean_admin_role` (nullable-колонки, CHECK роли) → трекинг
   таблиц в Hasura console → metadata выгрузить.
2. UI и seed требуют `deanery_id` у группы; существующие группы привязываются
   на стенде администратором.
3. Заводится блок `DEAN_ADMIN` в `apply_role_permissions.py` → применение →
   `export_metadata.py`.
4. Вторая миграция: `study_group.deanery_id → NOT NULL`.

Группа без деканата в переходный период невидима для `DEAN_ADMIN`
(безопасный отказ), для `ADMIN`/`TEACHER` ничего не меняется.

### 7. Проверка (ручной чек-лист стенда)

1. `DEAN_ADMIN` не видит группы/студентов/кафедры чужих деканатов ни в
   списках, ни поиском, ни агрегатами дашборда.
2. Сквозная пара (преподаватель чужого деканата у группы своего) видна,
   редактируема; его студентам отметки не теряются в отчётах.
3. Учётки и ключи входа создаёт/отзывает только для своих преподавателей;
   `ADMIN` у `DEAN_ADMIN` выдать нельзя (CHECK и колонки).
4. Импорт Excel кладёт группы в свой деканат независимо от файла.
5. Правка ведомостей — только студентам своего деканата.
6. Журнал действий показывает только свои записи.
7. `pnpm --dir web check` чист; поведение `TEACHER`/`ADMIN` не изменилось
   (регресс по спискам и отчётам).
8. Запись в `CHANGELOG.md` с решениями владельца от 2026-10-27.

### 8. Последствия и риски

- Правил в metadata становится больше (~40 строк на роль) — цена
  централизованного скоупа; скрипт идемпотентен, дрейф ловит
  `apply_metadata.py --check`.
- Будущий SSO (Zitadel): роль и деканат должны попасть в claims провайдера —
  учесть при интеграции (AGENTS.md п.14).
- `DEAN_ADMIN` не может «порезать» чужие данные даже ошибкой запроса:
  фильтры серверные; клиентские списки наследуют скоуп автоматически.
