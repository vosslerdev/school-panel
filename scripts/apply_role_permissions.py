"""Permissions роли TEACHER через Hasura Metadata API.

Смысл: роль из access-токена приходит в Constellation как x-hasura-role, а
row-level фильтры ниже ограничивают выборку собственными данными
(AGENTS.md, P0 п.9). Сессионная переменная — x-hasura-user-id, она кладётся
в JWT web/lib/jwt.ts и совпадает с app_user.id (== teacher.id).

Роли STUDENT больше нет: по ТЗ клиентами системы являются только
преподаватели и администратор, студенты учётных записей не имеют
(решение владельца 2026-10-15) — скрипт заодно снимает её прежние права.

Чтение и запись разграничены намеренно (решение владельца, CHANGELOG):

  * чтение у TEACHER широкое — по ТЗ P2.2 отчёт «Студенты» показывает ВСЕ
    академические группы, студентов любой группы и все пропуски студента по
    всем предметам и преподавателям. Узкие row-level фильтры по «своим»
    данным этот отчёт просто скрывали (прежняя версия прав давала
    преподавателю 0 студентов в группах, где он не ведёт занятия);
  * запись остаётся узкой: отметку посещаемости преподаватель ставит и
    правит только по своим занятиям (ТЗ P1.4), а отчётные выборки править
    нельзя вовсе (ограничение «Основные ограничения»).

Запуск (стек должен быть запущен):
    python3 scripts/apply_role_permissions.py

Скрипт идемпотентен: существующие permissions заменяются, лишние удаляются.
"""

import json
import os
import urllib.error
import urllib.request

HASURA = os.environ.get("HASURA_METADATA_ENDPOINT", "http://localhost:8080/v1/metadata")
ADMIN_SECRET = os.environ.get("NHOST_ADMIN_SECRET", "nhost-admin-secret")
HEADERS = {"Content-Type": "application/json", "x-hasura-admin-secret": ADMIN_SECRET}

ME = {"_eq": "X-Hasura-User-Id"}

# Правило — кортеж (таблица, операция, фильтр) либо
# (таблица, операция, фильтр, список колонок). Фильтр для select — row-level
# условие, для insert/update — check.
ALL_COLUMNS = "*"

# ---------- TEACHER ----------

# Чтение: своего профиля и данных, которые нужны отчётам ТЗ (P2).
TEACHER = [
    # Своя учётная запись и профили администраторов: администратор — тоже
    # коллега, его аватар, «о себе» и подарки видны в «Моих коллегах».
    # У роли одна строка select на таблицу, поэтому фильтр объединён, а
    # колонки перечислены явно: password_hash и роль учителя не нужны
    # преподавателю (вход идёт от admin secret).
    ("app_user", "select", {"_or": [{"id": ME}, {"role": {"_eq": "ADMIN"}}]},
     ["id", "email", "role", "avatar", "bio", "gift_prefs"]),
    ("device", "select", {"id": ME}),
    # ФИО и профиль коллег: должность, контакты, кабинет, аватар и соцблоки —
    # нужно для списка «Все преподаватели» в дашборде (решение владельца);
    # почта коллег остаётся закрытой
    ("teacher", "select", {}, ["id", "name", "position", "phone", "office", "academic_degree", "academic_title", "avatar", "bio", "gift_prefs"]),
    # Расписание: свои занятия (P1.3), но отчёт по студенту показывает дату и
    # время занятий всех преподавателей (P2.2)
    ("discipline", "select", {}),
    ("class", "select", {}),
    # Отчёт «Студенты»: все академические группы (P2.2), их студенты и
    # суммарные пропуски каждого
    ("study_group", "select", {}),
    ("student", "select", {}),
    ("status", "select", {}),
]

# Запись: отметка посещаемости — только по своим занятиям (P1.4); состав
# курируемой группы ведёт куратор (решение владельца, CHANGELOG).
TEACHER_WRITE = [
    ("status", "insert", {"_and": [
        {"class": {"discipline": {"teacher_id": ME}}},
        {"student": {"group": {"disciplines": {"teacher_id": ME}}}},
    ]}),
    ("status", "update", {"class": {"discipline": {"teacher_id": ME}}}),
]

CURATOR = {"group": {"curator_id": ME}}
TEACHER_WRITE += [
    ("student", "insert", CURATOR),
    ("student", "update", CURATOR),
    ("student", "delete", CURATOR),
]

# Свои дисциплины преподаватель ведёт сам: добавляет предмет, переименовывает,
# привязывает группы (решение владельца, CHANGELOG) — граница: только свои строки.
OWN = {"teacher_id": ME}
TEACHER_WRITE += [
    ("discipline", "insert", OWN),
    ("discipline", "update", OWN),
    ("discipline", "delete", OWN),
]

# Профиль: ФИО, телефон, работа, аватар, био и подарки живут в профиле
# преподавателя (teacher) — их видят коллеги и отчёты; учётная запись правит
# только почту (у администратора, у которого строки teacher нет, ФИО лежит в
# app_user.name и правами ADMIN меняется без этого правила). password_hash и
# роль через это правило менять нельзя — колонок нет в списке.
TEACHER_WRITE += [
    ("app_user", "update", {"id": ME}, ["email"]),
    ("teacher", "update", {"id": ME}, [
        "name", "phone", "position", "academic_degree", "academic_title", "office",
        "avatar", "bio", "gift_prefs",
    ]),
]

# Своё расписание: преподаватель добавляет пары вручную, но только
# в дисциплины, которые ведёт сам (check по владельцу дисциплины).
TEACHER_WRITE += [
    ("class", "insert", {"discipline": {"teacher_id": ME}}),
]

# Редактирование пар (решение владельца 2026-10-21): владелец дисциплины
# или назначенный преподаватель пары — замещающий тоже правит свою пару.
TEACHER_WRITE += [
    ("class", "update", {"_or": [
        {"discipline": {"teacher_id": ME}},
        {"teacher_id": ME},
    ]}),
]

# Тикеты поддержки из раздела «Помощь»: создать и прочитать свои. Ответ
# администратора приезжает обновлением строки — прав на update нет.
TEACHER += [
    ("support_ticket", "select", {"user_id": ME}),
]
TEACHER_WRITE += [
    ("support_ticket", "insert", {"user_id": ME}, ["user_id", "subject", "body"]),
]

# ---------- STUDENT ----------

# Роли STUDENT нет: студенты не входят в систему, отдельных прав у них не
# остаётся. Прежние permissions роли снимаются в main().
RETIRED_ROLES: list[str] = ["STUDENT"]


def metadata(call_type: str, args: dict, ignore: tuple[str, ...] = ()) -> dict:
    payload = json.dumps({"type": call_type, "args": args}).encode()
    req = urllib.request.Request(HASURA, data=payload, headers=HEADERS, method="POST")
    try:
        with urllib.request.urlopen(req) as resp:
            return json.load(resp)
    except urllib.error.HTTPError as e:
        body = e.read().decode()[:300]
        if any(text in body for text in ignore):
            return {}
        raise SystemExit(f"{call_type} failed: {body}")


def table(name: str) -> dict:
    return {"schema": "public", "name": name}


def main() -> None:
    applied: list[str] = []
    role_rules = {"TEACHER": TEACHER + TEACHER_WRITE}

    # Чистка прежних правил роли: иначе после изменения схемы фильтров
    # останутся старые, более широкие permissions.
    tracked = {t["table"]["name"] for t in metadata("export_metadata", {})["sources"][0]["tables"]}
    for role, rules in role_rules.items():
        for tbl, kind in sorted({(r[0], r[1]) for r in rules}):
            if tbl in tracked:
                metadata(
                    f"pg_drop_{kind}_permission",
                    {"source": "default", "table": table(tbl), "role": role},
                    ignore=("does not exist",),
                )

    # Права несуществующих ролей снимаются со всех таблиц.
    dropped: list[str] = []
    for role in RETIRED_ROLES:
        for tbl in tracked:
            for kind in ("select", "insert", "update", "delete"):
                metadata(
                    f"pg_drop_{kind}_permission",
                    {"source": "default", "table": table(tbl), "role": role},
                    ignore=("does not exist",),
                )
                dropped.append(f"{role} {kind} {tbl}")

    for role, rules in role_rules.items():
        for tbl, kind, row_filter, *rest in rules:
            columns = rest[0] if rest else ALL_COLUMNS
            permission: dict
            if kind == "select":
                permission = {"columns": columns, "filter": row_filter, "allow_aggregations": True}
            elif kind == "delete":
                # у delete есть только filter: удалять можно то, что он описывает
                permission = {"filter": row_filter}
            else:
                # filter обязателен и для insert, и для update (Hasura требует
                # его всегда), check ограничивает саму операцию
                permission = {"columns": columns, "filter": row_filter, "check": row_filter}
            metadata(
                f"pg_create_{kind}_permission",
                {"source": "default", "table": table(tbl), "role": role, "permission": permission},
            )
            applied.append(f"{role}: {kind} {tbl}")

    print("created permissions:")
    for line in applied:
        print("  " + line)
    if dropped:
        print("dropped permissions of retired roles:")
        for line in dropped:
            print("  " + line)


if __name__ == "__main__":
    main()
