"""Разовый скрипт: перетрекание таблиц после миграции rename_user_group."""

import json
import urllib.request

HASURA = "http://localhost:8080/v1/metadata"
HEADERS = {"Content-Type": "application/json", "x-hasura-admin-secret": "nhost-admin-secret"}

OLD_TABLES = ["user", "group", "teacher", "student", "device", "discipline", "class", "status"]
NEW_TABLES = ["app_user", "study_group", "teacher", "student", "device", "discipline", "class", "status"]


def metadata(call_type: str, args: dict) -> object:
    payload = json.dumps({"type": call_type, "args": args}).encode()
    req = urllib.request.Request(HASURA, data=payload, headers=HEADERS, method="POST")
    with urllib.request.urlopen(req) as resp:
        return json.load(resp)


for t in OLD_TABLES:
    try:
        metadata("pg_untrack_table", {"source": "default", "table": {"schema": "public", "name": t}, "cascade": True})
        print("untracked:", t)
    except Exception as e:
        print("untrack skip:", t, str(e)[:120])

for t in NEW_TABLES:
    try:
        metadata("pg_track_table", {"source": "default", "table": {"schema": "public", "name": t}})
        print("tracked:", t)
    except Exception as e:
        print("track ERROR:", t, str(e)[:120])
