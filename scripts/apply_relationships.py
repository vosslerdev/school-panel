"""Разовый скрипт: создаёт relationships в Hasura metadata на основе FK схемы.

Object-relationships нужны для отображения связанных данных (группа студента,
преподаватель дисциплины) и для nested-вставки user + профиль одной мутацией.
"""

import json
import urllib.request

HASURA = "http://localhost:8080/v1/metadata"
HEADERS = {"Content-Type": "application/json", "x-hasura-admin-secret": "nhost-admin-secret"}

# (type, table, name, using)
RELATIONSHIPS = [
    ("object", "teacher", "user", {"foreign_key_constraint_on": "id"}),
    ("object", "device", "teacher", {"foreign_key_constraint_on": "id"}),
    ("object", "device", "user", {"manual_configuration": {"remote_table": {"schema": "public", "name": "app_user"}, "column_mapping": {"id": "id"}}}),
    ("object", "student", "user", {"foreign_key_constraint_on": "id"}),
    ("object", "student", "group", {"foreign_key_constraint_on": "group_id"}),
    ("object", "discipline", "teacher", {"foreign_key_constraint_on": "teacher_id"}),
    ("object", "discipline", "group", {"foreign_key_constraint_on": "group_id"}),
    ("object", "class", "discipline", {"foreign_key_constraint_on": "discipline_id"}),
    ("object", "status", "student", {"foreign_key_constraint_on": "student_id"}),
    ("object", "status", "class", {"foreign_key_constraint_on": "class_id"}),
    # org_structure: кафедра и вышестоящий преподаватель в карточке учителя;
    # начальник — ссылка на ту же таблицу teacher
    ("object", "teacher", "department", {"foreign_key_constraint_on": "department_id"}),
    ("object", "teacher", "superior", {"foreign_key_constraint_on": "superior_id"}),
    # кафедра принадлежит деканату; список кафедр в карточке деканата
    ("object", "department", "deanery", {"foreign_key_constraint_on": "deanery_id"}),
    ("array", "deanery", "departments", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "department"}, "columns": ["deanery_id"]}}),
    # куратор группы: преподаватель, ведущий состав группы (решение владельца)
    ("object", "study_group", "curator", {"foreign_key_constraint_on": "curator_id"}),
    # device_invitation.teacher: приглашение указывает на преподавателя,
    # имя нужно админскому списку устройств и bind-ответу мобильного клиента
    ("object", "device_invitation", "teacher", {"foreign_key_constraint_on": "teacher_id"}),
    # ключи входа: чей ключ — в админском списке ключей; created_by остаётся
    # колонкой (relationship нельзя назвать именем существующей колонки)
    ("object", "teacher_login_key", "teacher", {"foreign_key_constraint_on": "teacher_id"}),
    # тикет поддержки: кто автор и кто ответил (страницы «Помощь» и «Алерты»)
    ("object", "support_ticket", "user", {"foreign_key_constraint_on": "user_id"}),
    ("object", "support_ticket", "admin", {"foreign_key_constraint_on": "admin_id"}),
    # журнал действий: кто совершил запись (в админском журнале)
    ("object", "audit_log", "actor", {"foreign_key_constraint_on": "actor_id"}),
    # user -> профиль: FK на стороне профиля, нужна ручная конфигурация
    ("object", "app_user", "teacher", {"manual_configuration": {"remote_table": {"schema": "public", "name": "teacher"}, "column_mapping": {"id": "id"}}}),
    ("object", "app_user", "student", {"manual_configuration": {"remote_table": {"schema": "public", "name": "student"}, "column_mapping": {"id": "id"}}}),
    ("array", "study_group", "students", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "student"}, "columns": ["group_id"]}}),
    ("array", "study_group", "disciplines", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "discipline"}, "columns": ["group_id"]}}),
    ("array", "teacher", "disciplines", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "discipline"}, "columns": ["teacher_id"]}}),
    ("array", "discipline", "classes", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "class"}, "columns": ["discipline_id"]}}),
    ("array", "student", "statuses", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "status"}, "columns": ["student_id"]}}),
    ("array", "class", "statuses", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "status"}, "columns": ["class_id"]}}),
]


def metadata(call_type: str, args: dict) -> object:
    payload = json.dumps({"type": call_type, "args": args}).encode()
    req = urllib.request.Request(HASURA, data=payload, headers=HEADERS, method="POST")
    with urllib.request.urlopen(req) as resp:
        return json.load(resp)


created, skipped, failed = [], [], []
for rel_type, table, name, using in RELATIONSHIPS:
    call = f"pg_create_{rel_type}_relationship"
    try:
        metadata(call, {"source": "default", "table": {"schema": "public", "name": table}, "name": name, "using": using})
        created.append(f"{table}.{name}")
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        if "already" in body:
            skipped.append(f"{table}.{name}")
        else:
            failed.append(f"{table}.{name}: {body}")
    except Exception as e:
        failed.append(f"{table}.{name}: {e}")

print("created:", created)
print("skipped (already exist):", skipped)
for f in failed:
    print(f"ERROR {f}")
if failed:
    raise SystemExit(1)
