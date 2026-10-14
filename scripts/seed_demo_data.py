"""Демонстрационные данные (моки) системы учёта посещаемости ВГУ.

Наполняет стенд правдоподобным набором: деканаты, кафедры, преподаватели,
академические группы, студенты, дисциплины, расписание на несколько недель
вокруг сегодняшнего дня и отметки посещаемости по прошедшим парам.

Все учётные записи создаются в корпоративном домене @vsu.by — том же, что
использует веб-клиент (web/lib/company.ts). Данные детерминированы: при
одинаковом --seed набор повторяется.

Скрипт не дописывает данные по частям: если на стенде уже есть его объекты,
он останавливается и предлагает --reset. Так на стенде не появляется
половинчатая дублирующая структура.

Запуск (стек должен быть запущен):
    python3 scripts/seed_demo_data.py
    python3 scripts/seed_demo_data.py --reset --students-per-group 15
    python3 scripts/seed_demo_data.py --dry-run
"""

import argparse
import datetime as dt
import getpass
import json
import os
import random
import sys
from dataclasses import dataclass, field

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from create_user import GRAPHQL as DEFAULT_GRAPHQL, hash_password  # noqa: E402

import urllib.request  # noqa: E402

EMAIL_DOMAIN = "vsu.by"
CHUNK = 200

# Слоты расписания: (день недели 0=понедельник, начало, конец)
SLOTS = [(0, "08:00", "09:30"), (2, "08:00", "09:30"), (3, "10:00", "11:30"),
         (1, "13:30", "15:00"), (4, "13:30", "15:00"), (0, "15:10", "16:40")]
ROOMS = ["1-215", "1-217", "2-104", "3-312", "5-201", "5-206"]

ADMIN_EMAIL = f"admin@{EMAIL_DOMAIN}"

DEANERIES = [
    {"name": "Деканат информационных технологий", "room": "1-215", "phone": "+375 212 44 51 02"},
    {"name": "Деканат экономики и управления", "room": "4-101", "phone": "+375 212 44 51 04"},
]

DEPARTMENTS = [
    {"name": "Кафедра информационных технологий", "deanery": 0},
    {"name": "Кафедра вычислительной техники и сетей", "deanery": 0},
    {"name": "Кафедра экономики предприятия", "deanery": 1},
]

TEACHERS = [
    {"last": "Иванов", "first": "Иван", "middle": "Иванович", "position": "доцент",
     "degree": "кандидат технических наук", "title": "доцент",
     "department": 0, "office": "1-318", "phone": "+375 29 512 40 11"},
    {"last": "Петрова", "first": "Анна", "middle": "Сергеевна", "position": "профессор",
     "degree": "доктор технических наук", "title": "профессор",
     "department": 0, "office": "1-320", "phone": "+375 29 512 40 12"},
    {"last": "Сидоров", "first": "Пётр", "middle": "Николаевич",
     "position": "старший преподаватель", "degree": "", "title": "",
     "department": 1, "office": "3-105", "phone": "+375 29 512 40 13"},
    {"last": "Кузнецова", "first": "Мария", "middle": "Александровна", "position": "доцент",
     "degree": "кандидат экономических наук", "title": "доцент",
     "department": 2, "office": "4-118", "phone": "+375 29 512 40 14"},
    {"last": "Мороз", "first": "Дмитрий", "middle": "Олегович", "position": "ассистент",
     "degree": "", "title": "",
     "department": 1, "office": "3-107", "phone": "+375 29 512 40 15"},
]

GROUPS = [
    {"name": "ИВТ-21", "year": 2021},
    {"name": "ПИ-22", "year": 2022},
    {"name": "ЭК-21", "year": 2021},
    {"name": "БИТ-23", "year": 2023},
]

# (название дисциплины, индекс преподавателя, индексы групп)
DISCIPLINES = [
    ("Математика", 0, [0, 2]),
    ("Программирование", 1, [0, 1]),
    ("Базы данных", 0, [1]),
    ("Вычислительные сети", 2, [1, 3]),
    ("Архитектура компьютера", 4, [3]),
    ("Микроконтроллерные системы", 2, [0]),
    ("Экономика предприятия", 3, [2]),
    ("Бухгалтерский учёт", 3, [2]),
]

FAMILY_NAMES = [
    "Абрамов", "Белов", "Волков", "Григорьев", "Данилов", "Ефимов", "Жуков", "Зайцев",
    "Ильюшенко", "Ковалёв", "Лебедев", "Масюк", "Новиков", "Осипов", "Панов", "Рыков",
    "Савельев", "Терентьев", "Усов", "Фролов", "Хомутов", "Цветков", "Чернов", "Шаппо",
    "Щербак", "Якубович", "Богданов", "Кручков", "Литвин", "Марчук", "Носов", "Пилипчук",
]
GIVEN_NAMES = [
    "Александр", "Алёна", "Алина", "Артём", "Вадим", "Валентина", "Василий", "Виктория",
    "Глеб", "Денис", "Диана", "Егор", "Елена", "Игорь", "Инна", "Кирилл", "Ксения",
    "Леонид", "Людмила", "Максим", "Маргарита", "Никита", "Ольга", "Павел", "Полина",
    "Роман", "Светлана", "Сергей", "Татьяна", "Фёдор", "Юлия", "Ярослав",
]

_TRANSLIT = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e", "ж": "zh",
    "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m", "н": "n", "о": "o",
    "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ф": "f", "х": "kh", "ц": "ts",
    "ч": "ch", "ш": "sh", "щ": "shch", "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu",
    "я": "ya",
}


def translit(value: str) -> str:
    return "".join(_TRANSLIT.get(ch, ch) for ch in value.lower())


def full_name(person: dict) -> str:
    return f"{person['last']} {person['first']} {person['middle']}"


# ---------- доступ к БД через Constellation ----------

class Api:
    """Тонкая обёртка над GraphQL: admin secret, как у scripts/create_user.py."""

    def __init__(self, endpoint: str, admin_secret: str) -> None:
        self.endpoint = endpoint
        self.admin_secret = admin_secret

    def call(self, query: str, variables: dict | None = None) -> dict:
        payload = json.dumps({"query": query, "variables": variables or {}}).encode()
        req = urllib.request.Request(
            self.endpoint,
            data=payload,
            headers={"Content-Type": "application/json",
                     "x-hasura-admin-secret": self.admin_secret},
            method="POST",
        )
        with urllib.request.urlopen(req) as resp:
            body = json.load(resp)
        if body.get("errors"):
            raise SystemExit("GraphQL error: " + "; ".join(e["message"] for e in body["errors"]))
        return body["data"]

    def bulk_insert(self, table: str, rows: list) -> None:
        for start in range(0, len(rows), CHUNK):
            self.call(
                f"""mutation ($rows: [{table}_insert_input!]!) {{
                       insert_{table}(objects: $rows) {{ affected_rows }}
                   }}""",
                {"rows": rows[start:start + CHUNK]},
            )

    def delete_where(self, table: str, bool_exp: str, ids: list) -> None:
        """Массовое удаление по набору id.

        Constellation не знает *_delete_input (в отличие от Hasura): delete
        принимает только *_bool_exp и сносит сразу все подходящие строки.
        Пустой список означает «ничего не удалять» — запрос не отправляется.
        """
        if not ids:
            return
        self.call(
            f"""mutation ($ids: [Int!]!) {{
                   affected: delete_{table}(where: {bool_exp}) {{ affected_rows }}
               }}""",
            {"ids": ids},
        )

    def ids_where(self, table: str, column: str, values: list) -> list:
        if not values:
            return []
        data = self.call(
            f"query ($v: [Int!]!) {{ rows: {table}(where: {{ {column}: {{ _in: $v }} }}) {{ id }} }}",
            {"v": values},
        )
        return [row["id"] for row in data["rows"]]

    def rows_named(self, table: str, names: list) -> list:
        if not names:
            return []
        data = self.call(
            f"query ($n: [String!]!) {{ rows: {table}(where: {{ name: {{ _in: $n }} }}) {{ id name }} }}",
            {"n": names},
        )
        return data["rows"]


# ---------- вставка сущностей ----------

def insert_admin(api: Api, email: str, password_hash: str) -> int:
    return create_user(api, email, "ADMIN", password_hash)


def create_user(api: Api, email: str, role: str, password_hash: str) -> int:
    """Учётная запись создаётся первой и сама выдаёт id.

    Профиль teacher/student делит с app_user один и тот же ключ, поэтому id
    профиля берётся из returning. Явный id в app_user вставлять нельзя:
    сиквенция отстала бы от наполненной таблицы и следующая вставка без id
    столкнулась бы с первичным ключом.
    """
    data = api.call(
        """mutation ($email: String!, $hash: String!, $role: String!) {
             insert_app_user(objects: [{ email: $email, password_hash: $hash, role: $role }]) {
               returning { id }
             }
           }""",
        {"email": email, "hash": password_hash, "role": role},
    )
    return data["insert_app_user"]["returning"][0]["id"]


def insert_teacher(api: Api, user_id: int, person: dict, department_id: int) -> int:
    data = api.call(
        """mutation ($id: Int!, $name: String!, $position: String!,
                      $degree: String!, $title: String!,
                      $departmentId: Int!, $office: String, $phone: String) {
             insert_teacher(objects: [{
               id: $id, name: $name, position: $position,
               academic_degree: $degree, academic_title: $title,
               department_id: $departmentId, office: $office, phone: $phone
             }]) { returning { id } }
           }""",
        {"id": user_id, "name": full_name(person), "position": person["position"],
         "degree": person["degree"], "title": person["title"],
         "departmentId": department_id, "office": person["office"], "phone": person["phone"]},
    )
    return data["insert_teacher"]["returning"][0]["id"]


def insert_student(api: Api, user_id: int, name: str, group_id: int) -> int:
    data = api.call(
        """mutation ($id: Int!, $name: String!, $groupId: Int!) {
             insert_student(objects: [{ id: $id, name: $name, group_id: $groupId }]) {
               returning { id }
             }
           }""",
        {"id": user_id, "name": name, "groupId": group_id},
    )
    return data["insert_student"]["returning"][0]["id"]


def insert_deanery(api: Api, row: dict) -> int:
    data = api.call(
        """mutation ($name: String!, $room: String, $phone: String) {
             insert_deanery(objects: [{ name: $name, room: $room, phone: $phone }]) { returning { id } }
           }""",
        row,
    )
    return data["insert_deanery"]["returning"][0]["id"]


def insert_department(api: Api, name: str, deanery_id: int) -> int:
    data = api.call(
        """mutation ($name: String!, $d: Int!) {
             insert_department(objects: [{ name: $name, deanery_id: $d }]) { returning { id } }
           }""",
        {"name": name, "d": deanery_id},
    )
    return data["insert_department"]["returning"][0]["id"]


def insert_group(api: Api, name: str, year: int) -> int:
    data = api.call(
        """mutation ($name: String!, $year: Int!) {
             insert_study_group(objects: [{ name: $name, year: $year }]) { returning { id } }
           }""",
        {"name": name, "year": year},
    )
    return data["insert_study_group"]["returning"][0]["id"]


def insert_discipline(api: Api, name: str, teacher_id: int, group_id: int) -> int:
    data = api.call(
        """mutation ($name: String!, $t: Int!, $g: Int!) {
             insert_discipline(objects: [{ name: $name, teacher_id: $t, group_id: $g }]) {
               returning { id }
             }
           }""",
        {"name": name, "t": teacher_id, "g": group_id},
    )
    return data["insert_discipline"]["returning"][0]["id"]


# ---------- проверка и очистка ----------

def detect_existing(api: Api) -> list:
    """Что из демо-набора уже есть на стенде."""
    found = []
    data = api.call(
        "query ($emails: [String!]!) { app_user(where: { email: { _in: $emails } }) { email } }",
        {"emails": [f"{translit(t['last'])}@{EMAIL_DOMAIN}" for t in TEACHERS]},
    )
    if data["app_user"]:
        found.append(f"преподаватели ({len(data['app_user'])})")
    groups = api.rows_named("study_group", [g["name"] for g in GROUPS])
    if groups:
        found.append("группы (" + ", ".join(g["name"] for g in groups) + ")")
    deans = api.rows_named("deanery", [d["name"] for d in DEANERIES])
    if deans:
        found.append(f"деканаты ({len(deans)})")
    deps = api.rows_named("department", [d["name"] for d in DEPARTMENTS])
    if deps:
        found.append(f"кафедры ({len(deps)})")
    return found


def reset(api: Api) -> None:
    """Удаляет только объекты демо-набора. Порядок — по внешним ключам (каскада нет)."""
    group_ids = [row["id"] for row in api.rows_named("study_group", [g["name"] for g in GROUPS])]
    dept_ids = [row["id"] for row in api.rows_named("department", [d["name"] for d in DEPARTMENTS])]
    dean_ids = [row["id"] for row in api.rows_named("deanery", [d["name"] for d in DEANERIES])]

    data = api.call(
        "query ($emails: [String!]!) { app_user(where: { email: { _in: $emails } }) { id } }",
        {"emails": [f"{translit(t['last'])}@{EMAIL_DOMAIN}" for t in TEACHERS]},
    )
    teacher_ids = [row["id"] for row in data["app_user"]]

    # Студенты демо-групп. Группы принадлежат скрипту по имени, поэтому
    # удаляются все студенты группы, а не только с корпоративной почтой:
    # иначе на группе останутся записи, нарушающие внешний ключ.
    student_ids: list = []
    if group_ids:
        student_ids = api.ids_where("student", "group_id", group_ids)

    # Дисциплины демо-набора: по преподавателям демо-набора и по демо-группам.
    discipline_ids: list = []
    if group_ids or teacher_ids:
        parts, params = [], {}
        if group_ids:
            parts.append("{ group_id: { _in: $g } }")
            params["g"] = group_ids
        if teacher_ids:
            parts.append("{ teacher_id: { _in: $t } }")
            params["t"] = teacher_ids
        data = api.call(
            f"""query ($g: [Int!], $t: [Int!]) {{
                    discipline(where: {{ _or: [{", ".join(parts)}] }}) {{ id }}
                }}""",
            params,
        )
        discipline_ids = [row["id"] for row in data["discipline"]]

    class_ids = api.ids_where("class", "discipline_id", discipline_ids)
    # Отметки живут по парам: снос занятий без сноса status упал бы по FK.
    api.delete_where("status", "{ class_id: { _in: $ids } }", class_ids)
    api.delete_where("class", "{ id: { _in: $ids } }", class_ids)
    api.delete_where("discipline", "{ id: { _in: $ids } }", discipline_ids)
    api.delete_where("student", "{ id: { _in: $ids } }", student_ids)
    api.delete_where("app_user", "{ id: { _in: $ids } }", student_ids)
    api.delete_where("study_group", "{ id: { _in: $ids } }", group_ids)

    api.delete_where("device", "{ id: { _in: $ids } }", teacher_ids)
    api.delete_where("device_invitation", "{ teacher_id: { _in: $ids } }", teacher_ids)
    api.delete_where("teacher", "{ id: { _in: $ids } }", teacher_ids)
    api.delete_where("app_user", "{ id: { _in: $ids } }", teacher_ids)

    # Сначала преподаватели чужих кафедр (иначе FK), затем сами кафедры.
    api.delete_where("teacher", "{ department_id: { _in: $ids } }", dept_ids)
    api.delete_where("department", "{ id: { _in: $ids } }", dept_ids)
    api.delete_where("department", "{ deanery_id: { _in: $ids } }", dean_ids)
    api.delete_where("deanery", "{ id: { _in: $ids } }", dean_ids)

    # Демо-администратор принадлежит скрипту по адресу; его сессии
    # удаляются каскадом вместе с учётной записью.
    data = api.call(
        "query ($email: String!) { app_user(where: { email: { _eq: $email } }) { id } }",
        {"email": ADMIN_EMAIL},
    )
    admin_ids = [row["id"] for row in data["app_user"]]
    api.delete_where("app_user", "{ id: { _in: $ids } }", admin_ids)


# ---------- расписание и посещаемость ----------

def build_classes(rng: random.Random, disciplines: list, today: dt.date, weeks: int) -> list:
    """Пары от (сегодня − weeks) до (сегодня + 2 недели) по слотам расписания."""
    start = today - dt.timedelta(weeks=weeks)
    end = today + dt.timedelta(weeks=2)
    rows = []
    for index, disc in enumerate(disciplines):
        for slot in (SLOTS[index % 3], SLOTS[(index + 2) % len(SLOTS)]):
            weekday, time_start, time_end = slot
            day = start + dt.timedelta(days=(weekday - start.weekday()) % 7)
            while day <= end:
                rows.append({
                    "discipline_id": disc["id"],
                    "group_id": disc["group_id"],
                    "date": day.isoformat(),
                    "time_start": time_start,
                    "time_end": time_end,
                    "room": ROOMS[rng.randrange(len(ROOMS))],
                })
                day += dt.timedelta(days=7)
    rows.sort(key=lambda r: (r["date"], r["time_start"], r["discipline_id"]))
    return rows


def insert_classes(api: Api, rows: list) -> list:
    """Пары вставляются по одной: нужен id каждой для отметок посещаемости."""
    inserted = []
    for row in rows:
        data = api.call(
            """mutation ($d: Int!, $date: date!, $from: time!, $to: time!, $room: String!) {
                 insert_class(objects: [{
                   discipline_id: $d, date: $date, time_start: $from, time_end: $to, room: $room
                 }]) { returning { id } }
               }""",
            {"d": row["discipline_id"], "date": row["date"], "from": row["time_start"],
             "to": row["time_end"], "room": row["room"]},
        )
        inserted.append(dict(row, id=data["insert_class"]["returning"][0]["id"]))
    return inserted


def build_statuses(rng: random.Random, classes: list, students_by_group: dict,
                   today: dt.date) -> list:
    """Отметки по прошедшим парам: ~8% пропусков и ~8% «пара не отмечена»."""
    rows = []
    for row in classes:
        if row["date"] >= today.isoformat():
            continue
        for student in students_by_group.get(row["group_id"], []):
            roll = rng.random()
            if roll < 0.08:
                present = False
            elif roll < 0.92:
                present = True
            else:
                continue  # преподаватель ещё не отмечал эту пару
            rows.append({"class_id": row["id"], "student_id": student["id"], "present": present})
    return rows


# ---------- адреса ----------

def student_email(family: str, given: str, used: set) -> str:
    """Почта студента в домене компании: и.фамилия, при коллизии — с номером."""
    base = f"{translit(given)[0]}.{translit(family)}"
    for suffix in ("", *[str(n) for n in range(2, 100)]):
        candidate = f"{base}{suffix}@{EMAIL_DOMAIN}"
        if candidate not in used:
            return candidate
    raise SystemExit(f"Не удалось подобрать адрес для {family} {given}")


def teacher_emails() -> list:
    emails = []
    for teacher in TEACHERS:
        email = f"{translit(teacher['last'])}@{EMAIL_DOMAIN}"
        if email in emails or email == ADMIN_EMAIL:
            raise SystemExit(f"Коллизия адресов преподавателей: {email}")
        emails.append(email)
    return emails


# ---------- основной сценарий ----------

def main() -> None:
    parser = argparse.ArgumentParser(description="Демо-данные (моки) системы учёта посещаемости")
    parser.add_argument("--graphql", default=os.environ.get("GRAPHQL_ENDPOINT", DEFAULT_GRAPHQL),
                        help="GraphQL endpoint Constellation")
    parser.add_argument("--admin-secret", default=os.environ.get("NHOST_ADMIN_SECRET",
                                                                   "nhost-admin-secret"))
    parser.add_argument("--password", default=None,
                        help="пароль всем демо-учётным записям (иначе — ввод с терминала)")
    parser.add_argument("--students-per-group", type=int, default=12)
    parser.add_argument("--weeks", type=int, default=8, help="сколько недель истории расписания")
    parser.add_argument("--seed", type=int, default=20261013, help="зерно генератора")
    parser.add_argument("--reset", action="store_true", help="сначала удалить данные этого скрипта")
    parser.add_argument("--dry-run", action="store_true", help="показать план, базу не менять")
    args = parser.parse_args()

    api = Api(args.graphql, args.admin_secret)
    emails = teacher_emails()
    today = dt.date.today()

    if args.reset and not args.dry_run:
        print("Очистка прежних демо-данных…")
        reset(api)
        print("  готово")

    found = detect_existing(api)
    if found:
        raise SystemExit(
            "На стенде уже есть демо-данные: " + ", ".join(found) + ".\n"
            "Дозаполнение запрещено, чтобы не задвоить структуру. "
            "Пересоздать: python3 scripts/seed_demo_data.py --reset"
        )

    print(f"План демо-данных (сегодня {today.isoformat()}, seed={args.seed}):")
    print(f"  {len(DEANERIES)} деканата, {len(DEPARTMENTS)} кафедры, {len(TEACHERS)} преподавателей, "
          f"{len(GROUPS)} группы, {len(GROUPS) * args.students_per_group} студентов, "
          f"{len(DISCIPLINES)} дисциплин, {args.weeks} недель истории + 2 недели вперёд")
    print(f"  домен почты: @{EMAIL_DOMAIN}")
    print(f"  администратор: {ADMIN_EMAIL}")

    if args.dry_run:
        for email, teacher in zip(emails, TEACHERS):
            print(f"  преподаватель: {email} — {full_name(teacher)}")
        print("Режим --dry-run: база не изменяется.")
        return

    password = args.password or getpass.getpass("Пароль для всех демо-учётных записей: ")
    if len(password) < 8:
        raise SystemExit("Пароль короче 8 символов")
    password_hash = hash_password(password)

    print("Создание данных…")
    deanery_ids = [insert_deanery(api, row) for row in DEANERIES]
    print(f"  деканаты: {len(deanery_ids)}")

    department_ids = [insert_department(api, row["name"], deanery_ids[row["deanery"]])
                      for row in DEPARTMENTS]
    print(f"  кафедры: {len(department_ids)}")

    # Учётные записи идут первыми: профили делят с ними первичный ключ.
    admin_id = insert_admin(api, ADMIN_EMAIL, password_hash)
    print(f"  администратор: {ADMIN_EMAIL} (id={admin_id})")

    teacher_ids = []
    for teacher, email in zip(TEACHERS, emails):
        user_id = create_user(api, email, "TEACHER", password_hash)
        teacher_ids.append(
            insert_teacher(api, user_id, teacher, department_ids[teacher["department"]])
        )
    print(f"  преподаватели: {len(teacher_ids)}")

    group_ids = [insert_group(api, group["name"], group["year"]) for group in GROUPS]
    print(f"  группы: {len(group_ids)}")

    students_by_group: dict = {}
    used_emails = set(emails) | {ADMIN_EMAIL}
    for index, group in enumerate(GROUPS):
        students = []
        for n in range(args.students_per_group):
            family = FAMILY_NAMES[(index * args.students_per_group + n) % len(FAMILY_NAMES)]
            given = GIVEN_NAMES[(index * 7 + n * 3) % len(GIVEN_NAMES)]
            email = student_email(family, given, used_emails)
            used_emails.add(email)
            name = f"{family} {given}"
            user_id = create_user(api, email, "STUDENT", password_hash)
            sid = insert_student(api, user_id, name, group_ids[index])
            students.append({"id": sid, "name": name, "email": email})
        students_by_group[group_ids[index]] = students
    print(f"  студенты: {sum(len(v) for v in students_by_group.values())}")

    disciplines = []
    for name, teacher_index, group_indexes in DISCIPLINES:
        for group_index in group_indexes:
            disciplines.append({
                "id": insert_discipline(api, name, teacher_ids[teacher_index], group_ids[group_index]),
                "name": name,
                "teacher_id": teacher_ids[teacher_index],
                "group_id": group_ids[group_index],
            })
    print(f"  дисциплины: {len(disciplines)}")

    planned = build_classes(random.Random(args.seed), disciplines, today, args.weeks)
    classes = insert_classes(api, planned)
    print(f"  пары в расписании: {len(classes)}")

    statuses = build_statuses(random.Random(args.seed + 1), classes, students_by_group, today)
    api.bulk_insert("status", statuses)
    absent = sum(1 for row in statuses if not row["present"])
    print(f"  отметки посещаемости: {len(statuses)} (пропусков: {absent})")

    first_student = students_by_group[group_ids[0]][0]
    print()
    print("Готово. Вход в веб-клиент (http://localhost:3000/login), пароль у всех один:")
    print(f"  администратор  {ADMIN_EMAIL}")
    print(f"  преподаватель  {emails[0]}  ({full_name(TEACHERS[0])})")
    print(f"  студент        {first_student['email']}  ({first_student['name']}, {GROUPS[0]['name']})")
    print()
    print("Пересоздать стенд: python3 scripts/seed_demo_data.py --reset")


if __name__ == "__main__":
    main()