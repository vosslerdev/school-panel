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
    # коллега, его ФИО (app_user.name), аватар, «о себе» и подарки видны в
    # «Моих коллегах». Без name в списке колонок запрос не может выбрать
    # ФИО — и все администраторы в списке превращаются в «Администратора».
    # У роли одна строка select на таблицу, поэтому фильтр объединён, а
    # колонки перечислены явно: password_hash не нужна преподавателю
    # (вход идёт от admin secret).
    ("app_user", "select", {"_or": [{"id": ME}, {"role": {"_in": ["ADMIN", "DEAN_ADMIN"]}}]},
     ["id", "name", "email", "role", "avatar", "bio", "gift_prefs"]),
    ("device", "select", {"id": ME}),
    # ФИО и профиль коллег: должность, контакты, кабинет, аватар и соцблоки —
    # нужно для списка «Все преподаватели» в дашборде (решение владельца);
    # почта коллег остаётся закрытой
    ("teacher", "select", {}, ["id", "name", "position", "phone", "office", "academic_degree", "academic_title", "avatar", "bio", "gift_prefs"]),
    # Расписание: свои занятия (P1.3), но отчёт по студенту показывает дату и
    # время занятий всех преподавателей (P2.2)
    ("discipline", "select", {}),
    ("discipline_teacher", "select", {}),
    ("class", "select", {}),
    # Отчёт «Студенты»: все академические группы (P2.2), их студенты и
    # суммарные пропуски каждого
    ("study_group", "select", {}),
    ("student", "select", {}),
    ("status", "select", {}),
]

# Дисциплина доступна преподавателю по любому штатному назначению, а не только
# по основному teacher_id. У пары фактический преподаватель хранится в teacher_id;
# fallback нужен для исторических строк и ручных записей без назначения.
OWNER = {"teacher_id": ME}
OWN = {"_or": [OWNER, {"teacher_assignments": {"teacher_id": ME}}]}
CLASS_TAUGHT = {"_or": [
    {"teacher_id": ME},
    {"_and": [{"teacher_id": {"_is_null": True}}, {"discipline": OWN}]},
]}

# Запись: отметка посещаемости — только по своим занятиям (P1.4); состав
# курируемой группы ведёт куратор (решение владельца, CHANGELOG).
TEACHER_WRITE = [
    ("status", "insert", {"_and": [
        {"class": CLASS_TAUGHT},
        {"student": {"group": {"disciplines": OWN}}},
    ]}),
    ("status", "update", {"class": CLASS_TAUGHT}),
]

CURATOR = {"group": {"curator_id": ME}}
TEACHER_WRITE += [
    ("student", "insert", CURATOR),
    ("student", "update", CURATOR),
    ("student", "delete", CURATOR),
]

# Штатный со-преподаватель управляет дисциплиной и своим назначением; удалить
# всю общую дисциплину может только её основной владелец.
TEACHER_WRITE += [
    ("discipline", "insert", OWNER),
    ("discipline", "update", OWN),
    ("discipline", "delete", OWNER),
    ("discipline_teacher", "insert", {"teacher_id": ME}),
    ("discipline_teacher", "delete", {"teacher_id": ME}),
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

# Своё расписание: преподаватель добавляет пары в любую дисциплину, на которую
# назначен. Правку выполняет со-преподаватель дисциплины или фактический ведущий.
TEACHER_WRITE += [
    ("class", "insert", {"discipline": OWN}),
    ("class", "update", {"_or": [{"discipline": OWN}, CLASS_TAUGHT]}),
]

# Тикеты поддержки из раздела «Помощь»: создать и прочитать свои. Ответ
# администратора приезжает обновлением строки — прав на update нет.
TEACHER += [
    ("support_ticket", "select", {"user_id": ME}),
    ("support_ticket_message", "select", {"ticket": {"user_id": ME}}),
]
TEACHER_WRITE += [
    ("support_ticket", "insert", {"user_id": ME}, ["user_id", "subject", "body"]),
    ("support_ticket_message", "insert", {
        "_and": [{"ticket": {"user_id": ME}}, {"user_id": ME}],
    }, ["ticket_id", "user_id", "body"]),
]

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
# Учётная запись принадлежит деканату через кафедру преподавателя или через
# deanery_id администратора деканата. Используется для пользователей, тикетов
# и аудита: DEAN_ADMIN — полный администратор внутри своего namespace.
DU = {"_or": [{"teacher": TD}, {"deanery_id": DE}]}
# В очередь деканата входят только непереданные в ADMIN обращения. Свой
# тикет DEAN_ADMIN продолжает читать и дополнять и после передачи вверх.
DEAN_ASSIGNED_TICKET = {"_and": [{"user": DU}, {"assigned_to_role": {"_eq": "DEAN_ADMIN"}}]}
DEAN_READ_TICKET = {"_or": [{"user_id": ME}, DEAN_ASSIGNED_TICKET]}
# Дисциплина связана с деканатом через группу или любого назначенного
# преподавателя; у пары дополнительно учитывается фактический ведущий.
DISC = {"_or": [GD, {"teacher": TD}, {"teacher_assignments": {"teacher": TD}}]}
CLS = {
    "_or": [{"discipline": GD}, {"teacher": TD}, {"discipline": {"teacher": TD}}],
}

DEAN_ADMIN = [
    ("deanery", "select", {"id": DE}),
    ("department", "select", {"deanery_id": DE}),
    ("study_group", "select", {"deanery_id": DE}),
    ("student", "select", GD),
    # свои преподаватели + сквозные: кто ведёт занятия у групп деканата
    ("teacher", "select", {"_or": [TD, {"disciplines": GD}, {"discipline_assignments": {"discipline": GD}}]}),
    # своя учётка, преподаватели и администраторы своего деканата;
    # password_hash не отдаём
    ("app_user", "select", {"_or": [{"id": ME}, DU]},
     ["id", "email", "role", "name", "avatar", "bio", "gift_prefs", "deanery_id"]),
    ("teacher_login_key", "select", {"teacher": TD}),
    ("device", "select", {"teacher": TD}),
    ("device_invitation", "select", {"teacher": TD}),
    ("discipline", "select", DISC),
    ("discipline_teacher", "select", {"_or": [{"discipline": DISC}, {"teacher": TD}]}),
    ("class", "select", CLS),
    # полные отчёты: все отметки студентов деканата
    ("status", "select", SGD),
    ("support_ticket", "select", DEAN_READ_TICKET),
    ("support_ticket_message", "select", {"ticket": DEAN_READ_TICKET}),
    # журнал действий учётных записей деканата; строки без доказуемой
    # принадлежности к деканату скрыты (fail closed)
    ("audit_log", "select", {"actor": DU}),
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
    ("teacher", "insert", TD),
    ("teacher", "update", TD),
    ("teacher", "delete", TD),
    # учётки преподавателей и администраторов только своего деканата;
    # глобального ADMIN создать нельзя
    ("app_user", "insert", {"_or": [
        {"_and": [{"role": {"_eq": "TEACHER"}}, {"teacher": TD}]},
        {"_and": [{"role": {"_eq": "DEAN_ADMIN"}}, {"deanery_id": DE}]},
    ]}, ["email", "password_hash", "password_temporary", "role", "name", "avatar", "bio", "gift_prefs", "deanery_id"]),
    ("app_user", "update", {"_or": [{"id": ME}, DU]},
     ["email", "password_hash", "password_temporary", "name", "avatar", "bio", "gift_prefs"]),
    # удаление учётки своего преподавателя: проверка идёт по связи teacher,
    # поэтому BFF (entities/delete) удаляет учётку ДО строки профиля
    ("app_user", "delete", {"teacher": TD}),
    ("teacher_login_key", "insert", {"teacher": TD}),
    ("teacher_login_key", "update", {"teacher": TD}),
    ("teacher_login_key", "delete", {"teacher": TD}),
    # приглашения и привязки устройств преподавателей своего деканата
    ("device", "insert", {"teacher": TD}),
    ("device", "update", {"teacher": TD}),
    ("device", "delete", {"teacher": TD}),
    ("device_invitation", "insert", {"teacher": TD}),
    ("device_invitation", "update", {"teacher": TD}),
    ("device_invitation", "delete", {"teacher": TD}),
    # учебный процесс в границах чтения
    ("discipline", "insert", DISC),
    ("discipline", "update", DISC),
    ("discipline", "delete", DISC),
    ("discipline_teacher", "insert", {"_or": [{"discipline": DISC}, {"teacher": TD}]}),
    ("discipline_teacher", "update", {"_or": [{"discipline": DISC}, {"teacher": TD}]}),
    ("discipline_teacher", "delete", {"_or": [{"discipline": DISC}, {"teacher": TD}]}),
    ("class", "insert", CLS),
    ("class", "update", CLS),
    ("class", "delete", CLS),
    ("status", "insert", SGD),
    ("status", "update", SGD),
    ("status", "delete", SGD),
    # тикеты: свой сразу в ADMIN; moderировать только очередь деканата,
    # а в собственный переданный тикет можно дописывать как автору
    ("support_ticket", "insert", {"user_id": ME}, ["user_id", "subject", "body", "assigned_to_role"]),
    ("support_ticket", "update", DEAN_ASSIGNED_TICKET),
    ("support_ticket_message", "insert", {
        "_and": [
            {"user_id": ME},
            {"ticket": {"_or": [{"user_id": ME}, DEAN_ASSIGNED_TICKET]}},
        ],
    }, ["ticket_id", "user_id", "body"]),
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
    role_rules = {
        "TEACHER": TEACHER + TEACHER_WRITE,
        "DEAN_ADMIN": DEAN_ADMIN + DEAN_ADMIN_WRITE,
    }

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
