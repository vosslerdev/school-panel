"""Permissions роли ADMIN на все таблицы проекта через Hasura Metadata API.

Скрипт идемпотентен (как apply_role_permissions.py): перед созданием
permissions существующие удаляются, поэтому повторный запуск безопасен, а
перезатрекание таблицы в Hasura console легко чинится этим запуском.

Перечень таблиц общий с миграциями проекта: обязательно сверять его и с
nhost/migrations, и с nhost/metadata после выгрузки (scripts/export_metadata).
"""

import json
import os
import urllib.error
import urllib.request

TABLES = [
    "app_user", "audit_log", "auth_session", "class", "deanery", "department",
    "device", "device_invitation", "device_nonce", "discipline", "discipline_teacher",
    "status", "student", "study_group", "support_ticket", "support_ticket_message", "teacher",
    "teacher_login_key",
]

HASURA = os.environ.get("HASURA_METADATA_ENDPOINT", "http://localhost:8080/v1/metadata")
HEADERS = {"Content-Type": "application/json", "x-hasura-admin-secret": os.environ.get("NHOST_ADMIN_SECRET", "nhost-admin-secret")}


def metadata(call_type: str, args: dict, ignore: tuple[str, ...] = ()) -> object:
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


def main() -> None:
    live = metadata("export_metadata", {})
    tracked = {t["table"]["name"] for t in live["sources"][0]["tables"]}
    for t in TABLES:
        if t not in tracked:
            print(f"{t}: не затрекана — сначала трекайте таблицу (console или pg_track_table)")
            continue
        table = {"schema": "public", "name": t}
        # Drop и create — отдельными bulk: bulk атомарен, и если в одном
        # вызове смешать их, отсутствие права уводит «does not exist»-ом
        # в откат весь bulk, а права так и не создаются (это и терлось
        # с ADMIN-схемой Constellation без половины таблиц).
        metadata("bulk", [
            {"type": "pg_drop_select_permission", "args": {"source": "default", "table": table, "role": "ADMIN"}},
            {"type": "pg_drop_insert_permission", "args": {"source": "default", "table": table, "role": "ADMIN"}},
            {"type": "pg_drop_update_permission", "args": {"source": "default", "table": table, "role": "ADMIN"}},
            {"type": "pg_drop_delete_permission", "args": {"source": "default", "table": table, "role": "ADMIN"}},
        ], ignore=("does not exist",))
        metadata("bulk", [
            {"type": "pg_create_select_permission", "args": {"source": "default", "table": table, "role": "ADMIN",
                "permission": {"columns": "*", "filter": {}, "allow_aggregations": True}}},
            {"type": "pg_create_insert_permission", "args": {"source": "default", "table": table, "role": "ADMIN",
                "permission": {"columns": "*", "filter": {}, "check": {}}}},
            {"type": "pg_create_update_permission", "args": {"source": "default", "table": table, "role": "ADMIN",
                "permission": {"columns": "*", "filter": {}, "check": {}}}},
            {"type": "pg_create_delete_permission", "args": {"source": "default", "table": table, "role": "ADMIN",
                "permission": {"filter": {}}}},
        ], ignore=("already exists",))
        print(f"{t}: ADMIN select/insert/update/delete")
    print("проверьте файлы metadata: python3 scripts/export_metadata.py")


if __name__ == "__main__":
    main()