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
    # student.user больше не существует: учётных записей у студентов нет
    # (решение владельца 2026-10-15), профиль самодостаточен
    ("object", "student", "group", {"foreign_key_constraint_on": "group_id"}),
    ("object", "discipline", "teacher", {"foreign_key_constraint_on": "teacher_id"}),
    ("object", "discipline", "group", {"foreign_key_constraint_on": "group_id"}),
    ("object", "discipline_teacher", "discipline", {"foreign_key_constraint_on": "discipline_id"}),
    ("object", "discipline_teacher", "teacher", {"foreign_key_constraint_on": "teacher_id"}),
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
    # ADR-001: группа принадлежит деканату — фильтры скоупа DEAN_ADMIN
    ("object", "study_group", "deanery", {"foreign_key_constraint_on": "deanery_id"}),
    # ADR-001: назначенный замещающий преподаватель пары — фильтр class.teacher
    ("object", "class", "teacher", {"foreign_key_constraint_on": "teacher_id"}),
    # device_invitation.teacher: приглашение указывает на преподавателя,
    # имя нужно админскому списку устройств и bind-ответу мобильного клиента
    ("object", "device_invitation", "teacher", {"foreign_key_constraint_on": "teacher_id"}),
    # ключи входа: чей ключ — в админском списке ключей; created_by остаётся
    # колонкой (relationship нельзя назвать именем существующей колонки)
    ("object", "teacher_login_key", "teacher", {"foreign_key_constraint_on": "teacher_id"}),
    # тикет поддержки: кто автор, кто ответил и кто первым взял в работу
    # (claimed_by фиксируется один раз; admin_id — последний действовавший)
    ("object", "support_ticket", "user", {"foreign_key_constraint_on": "user_id"}),
    ("object", "support_ticket", "admin", {"foreign_key_constraint_on": "admin_id"}),
    ("object", "support_ticket", "claimer", {"foreign_key_constraint_on": "claimed_by"}),
    ("object", "support_ticket", "escalated_by_user", {"foreign_key_constraint_on": "escalated_by"}),
    ("object", "support_ticket_message", "ticket", {"foreign_key_constraint_on": "ticket_id"}),
    ("object", "support_ticket_message", "user", {"foreign_key_constraint_on": "user_id"}),
    ("array", "support_ticket", "messages", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "support_ticket_message"}, "columns": ["ticket_id"]}}),
    # журнал действий: кто совершил запись (в админском журнале)
    ("object", "audit_log", "actor", {"foreign_key_constraint_on": "actor_id"}),
    # user -> профиль: FK на стороне профиля, нужна ручная конфигурация.
    # Связи на student нет: учётных записей у студентов нет (2026-10-15).
    ("object", "app_user", "teacher", {"manual_configuration": {"remote_table": {"schema": "public", "name": "teacher"}, "column_mapping": {"id": "id"}}}),
    # ADR-001: деканат учётки DEAN_ADMIN — виден в списке пользователей
    ("object", "app_user", "deanery", {"foreign_key_constraint_on": "deanery_id"}),
    ("array", "study_group", "students", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "student"}, "columns": ["group_id"]}}),
    ("array", "study_group", "disciplines", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "discipline"}, "columns": ["group_id"]}}),
    ("array", "teacher", "disciplines", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "discipline"}, "columns": ["teacher_id"]}}),
    ("array", "teacher", "discipline_assignments", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "discipline_teacher"}, "columns": ["teacher_id"]}}),
    ("array", "discipline", "teacher_assignments", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "discipline_teacher"}, "columns": ["discipline_id"]}}),
    ("array", "discipline", "classes", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "class"}, "columns": ["discipline_id"]}}),
    ("array", "student", "statuses", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "status"}, "columns": ["student_id"]}}),
    ("array", "class", "statuses", {"foreign_key_constraint_on": {"table": {"schema": "public", "name": "status"}, "columns": ["class_id"]}}),
]


# Связи, убранные из RELATIONSHIPS: снимаются явно, иначе остались бы
# в metadata после «already exist»-пропусков.
REMOVED_RELATIONSHIPS = [
    # учётных записей у студентов больше нет (решение владельца 2026-10-15)
    ("student", "user"),
    ("app_user", "student"),
]


def metadata(call_type: str, args: dict) -> object:
    payload = json.dumps({"type": call_type, "args": args}).encode()
    req = urllib.request.Request(HASURA, data=payload, headers=HEADERS, method="POST")
    with urllib.request.urlopen(req) as resp:
        return json.load(resp)


removed, kept, failed_drop = [], [], []
for table, name in REMOVED_RELATIONSHIPS:
    try:
        metadata(
            "pg_drop_relationship",
            {"source": "default", "table": {"schema": "public", "name": table}, "relationship": name},
        )
        removed.append(f"{table}.{name}")
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        if "does not exist" in body or "not found" in body:
            kept.append(f"{table}.{name}")
        else:
            failed_drop.append(f"{table}.{name}: {body}")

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

print("removed:", removed)
print("not present:", kept)
print("created:", created)
print("skipped (already exist):", skipped)
for f in failed_drop:
    print(f"ERROR drop {f}")
for f in failed:
    print(f"ERROR {f}")
if failed or failed_drop:
    raise SystemExit(1)
