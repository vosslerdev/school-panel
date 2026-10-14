# Система учёта посещаемости

Начальный backend-каркас основан на Nhost и GraphQL-движке Constellation.

## Backend

- PostgreSQL — целевая база данных.
- Hasura используется внутри Nhost-стека только для управления metadata.
- Constellation обслуживает клиентский GraphQL API; приложения должны обращаться к GraphQL endpoint Constellation, а не к Hasura.
- Версия Constellation зафиксирована в `nhost/nhost.toml` как `0.7.1` (версия, найденная в changelog официального репозитория на 2026-10-13).

Подробности по статусу, ограничениям и безопасности см. в `AGENTS.md`.

## Локальная разработка

### Веб-клиент (`web/`)

```bash
pnpm --dir web install
pnpm --dir web dev
```

Веб-клиент v0.1.0 — панель администратора в стиле CRM (sidebar + topbar,
Tailwind CSS 4):

- `/` — дашборд со счётчиками сущностей;
- `/teachers`, `/students`, `/groups`, `/disciplines`, `/classes` — списки
  с поиском, фильтрами, пагинацией и CRUD;
- `/health` — проверка связи с GraphQL.

Архитектура запросов (BFF): браузер обращается только к route-обработчикам
Next.js (`/api/entities/[entity]`); сервер добавляет роль и admin-secret и
направляет запросы в Constellation. Не используется: `NEXT_PUBLIC_*`-переменные
с секретами и прямые запросы браузера к GraphQL.

Проверки качества:

```bash
pnpm --dir web lint        # ESLint 9 + правила next/core-web-vitals, next/typescript
pnpm --dir web typecheck   # tsc --noEmit
pnpm --dir web check       # оба сразу
```

Переменные окружения — в `web/.env.example` (`GRAPHQL_ENDPOINT`,
`JWT_SECRET`, `GRAPHQL_ADMIN_SECRET`). Копия — `web/.env.local` (в git не попадает).

#### Корпоративная почта

Основной домен учётных записей — `@vsu.by` (`COMPANY_EMAIL_DOMAIN` в
`web/lib/company.ts`). В форме входа и при создании преподавателя/студента
достаточно ввести имя ящика — домен подставится автоматически; явно указанный
домен (в том числе сторонний) не переписывается. Адрес нормализуется при вводе
(обрезка пробелов, нижний регистр). Ограничений домена на уровне БД нет:
`email` — это логин, а не корпоративный признак.

#### Демо-данные (моки)

```bash
python3 scripts/seed_demo_data.py --dry-run          # только план
python3 scripts/seed_demo_data.py                    # залить (пароль спросит)
python3 scripts/seed_demo_data.py --reset            # пересоздать стенд
```

Наполняет стенд деканатами, кафедрами, преподавателями, группами, студентами,
дисциплинами, расписанием на 8 недель назад и 2 недели вперёд, отметками
посещаемости. Все адреса — в домене `@vsu.by`, пароль общий. Скрипт не дописывает
данные по частям: если его объекты уже есть, он остановится и предложит `--reset`.
Полезные ключи: `--students-per-group`, `--weeks`, `--seed`, `--password`.

#### Импорт расписания из Excel

Страница `/admin/import` (роль `ADMIN`): загрузка xlsx деканата → предпросмотр
со статусами → «Импортировать». Группы и дисциплины создаются при отсутствии.
Преподаватели, которых нет, отмечаются галочкой прямо в предпросмотре: имя
записывается как в файле («Фамилия И. О.»), почта предложена транслитерацией
(редактируемая), пароль не выдаётся — вход преподавателя по ключу из
`/access-keys`. Строки без преподавателя в файле блокируются с причиной.

После изменения структуры БД таблицы затрекаются в Hasura console, затем
metadata выгружается: `python3 scripts/export_metadata.py`.

#### Авторизация

- `/login` — два способа входа: по email и паролю либо по ключу входа; `/api/auth/{login,access-key,refresh,logout,me}`.
- BFF выпускает access-токен (HS256 JWT, 15 мин) и refresh-токен (в БД только
  sha256-хеш) и кладёт их в httpOnly-cookie `nm_at` / `nm_rt`.
- Запросы к Constellation идут с Bearer-токеном пользователя: роль определяется
  токеном, доступ ограничивают permissions роли в Hasura metadata
  (`scripts/apply_admin_permissions.py` — `ADMIN`,
  `scripts/apply_role_permissions.py` — `TEACHER` и `STUDENT`).
- Пароли хешируются scrypt; admin secret используется только для входа и работы
  с таблицей сессий.

Учётные записи:

```bash
python3 scripts/create_user.py --email admin --role ADMIN
python3 scripts/create_user.py --email ivanov --role TEACHER \
  --teacher --name "Иванов Иван Иванович"
python3 scripts/create_user.py --email sidorov --role STUDENT \
  --student --group-id 1
```

Домен `@vsu.by` подставляется автоматически (см. «Корпоративная почта»); полный
адрес тоже принимается и не переписывается.

Страницы администрирования (`/`, `/teachers`, `/students`, …) доступны только
роли `ADMIN`, кабинет `/workspace` — ролям `TEACHER` и `ADMIN`.

#### Ключи входа преподавателя

Пока SSO не подключён (провайдером выбран Zitadel, см. `AGENTS.md` п.14),
преподаватель может входить по ключу вместо пароля:

- администратор выдаёт ключ на странице `/access-keys`; ключ показывается один раз,
  передаётся преподавателю и действует 30 дней;
- формат ключа — `NM-XXXX-XXXX-XXXX-XXXX`; в БД хранится только sha256-хеш,
  сам ключ не сохраняется;
- перевыпуск отзывает прежний ключ, отзыв есть и вручную;
- ключ даёт только роль `TEACHER`: права администратора он не открывает;
- перебор ограничен числом попыток с IP (как при входе по паролю).

Обе схемы входа используют один слой сессий: `/api/auth/access-key` выдаёт ту же
пару токенов, что и вход по паролю.

Забыли пароль — администратор задаёт временный на странице `/profile`
(«Пароль учётной записи»): пользователь находится по почте или телефону профиля,
пароль генерируется сервером (спецсимволы входят) или вводится вручную;
сессии пользователя при этом завершаются. Вход вместо пароля — по ключу
из `/access-keys`.

### Nhost-стек (backend)

```bash
docker compose up -d
```

- PostgreSQL: `localhost:5432` (postgres/postgres)
- Hasura console (metadata): `localhost:8080` — только для управления metadata
- Constellation playground: `localhost:8000` — сюда идут клиентские GraphQL-запросы

Секреты стека — в корневом `.env` (образец: `.env.example`): `JWT_SECRET` (общий
ключ подписи для Constellation, Hasura и веб-клиента) и `NHOST_ADMIN_SECRET`.
Веб-клиент читает `JWT_SECRET` и admin secret из `web/.env.local`.

### Применение миграций

```bash
docker exec -i nm-postgres-1 psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
  < nhost/migrations/<версия>/up.sql
```

Откат: аналогично через `down.sql`. После изменения структуры БД таблицы нужно
затрекать в Hasura console (`localhost:8080`), permissions роли `ADMIN`
пересоздаются скриптом `python3 scripts/apply_admin_permissions.py`.

### Hasura metadata

`nhost/metadata` — источник правды по отслеживаемым таблицам, связям и правам
ролей; Hasura console нужен только для точечных правок. После любого изменения
metadata (загрузка таблиц, правка прав в консоли) выгружайте её в репозиторий:

```bash
python3 scripts/export_metadata.py            # Hasura → nhost/metadata
python3 scripts/apply_metadata.py --check     # расхождения файлов и БД
python3 scripts/apply_metadata.py             # восстановить стенд из файлов
```

Порядок на чистом стенде: миграции → `apply_metadata.py`. Подробности и формат
файлов — в `nhost/metadata/README.md`.

### Nhost CLI (точечно)

Не используйте `nhost up`: он поднимает полную локальную платформу Nhost
(auth, storage, functions, mailhog и пр.), которая не соответствует принятой
архитектуре (3 контейнера) и порождает ~12 сервисов. CLI пригоден для точечных
операций (например, `nhost dev hasura ...` против запущенного стека).

## Текущее состояние

- Backend-каркас: конфигурация Nhost, миграции схемы данных (9 шт.), составные permissions ролей `ADMIN`/`TEACHER`/`STUDENT`; metadata проекта выгружена в `nhost/metadata` и восстанавливается скриптом `scripts/apply_metadata.py`.
- Веб-клиент: Next.js 15, JWT-авторизация и ролевые permissions работают; добавлены `lint`/`typecheck`, корпоративная почта `@vsu.by` и импорт расписания из Excel (`/admin/import`): предпросмотр, автосоздание групп и дисциплин, отсутствующие преподаватели добавляются прямо из предпросмотра с именем как в файле и подсказкой почты. Есть ESLint и typecheck, но нет автотестов.
- Мобильный клиент: каркас Expo (`mobile/`) с криптографией Ed25519 и привязкой по коду; привязка и защищённые запросы `/api/teacher` работают — подпись проверяется на BFF, скоуп преподавателя задаётся привязкой устройства.
- Отчёты преподавателя соответствуют ТЗ: роль `TEACHER` читает все группы, студентов и пропуски, но правит только свои занятия.
