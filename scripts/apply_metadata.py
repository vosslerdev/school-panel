"""Загружает Hasura metadata из nhost/metadata в стенд.

Обратная операция к scripts/export_metadata.py. Нужна, чтобы восстановить
metadata на чистом стенде (после пересоздания контейнера или `--reset`
сида) — без неё Hasura поднялся бы без отслеживаемых таблиц проекта и без
permissions ролей ADMIN/TEACHER/STUDENT.

Запуск (стек должен быть запущен):
    python3 scripts/apply_metadata.py            # применить как есть
    python3 scripts/apply_metadata.py --dry-run  # только показать сводку
    python3 scripts/apply_metadata.py --check    # сравнить с БД, ничего не меняя

Замена полная (replace_metadata): Hasura примет сбой, если в файлах
описание таблицы без соответствующей таблицы в БД, поэтому сначала
накатываются миграции (nhost/migrations), потом этот скрипт.
"""

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from metadata_io import METADATA_DIR, api, normalize, read_metadata  # noqa: E402


def summarize(metadata: dict) -> str:
    sources = metadata.get("sources") or []
    tables = [t["table"]["name"] for s in sources for t in s.get("tables", [])]
    roles = sorted({
        p["role"]
        for s in sources for t in s.get("tables", [])
        for key in ("select_permissions", "insert_permissions", "update_permissions", "delete_permissions")
        for p in t.get(key, [])
    })
    return (
        f"источников: {len(sources)}; таблиц: {len(tables)}; роли с правами: {', '.join(roles)}\n"
        f"таблицы: {', '.join(sorted(tables))}"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Загрузка Hasura metadata из nhost/metadata")
    parser.add_argument("--dir", default=str(METADATA_DIR), help="каталог metadata (по умолчанию nhost/metadata)")
    parser.add_argument("--dry-run", action="store_true", help="только показать сводку, не применять")
    parser.add_argument("--check", action="store_true", help="сравнить файлы с БД Hasura, ничего не применяя")
    args = parser.parse_args()

    metadata = read_metadata(Path(args.dir))
    print(summarize(metadata))

    if args.check:
        from_files = normalize(metadata)
        current = normalize(api("export_metadata", {}))
        if current == from_files:
            print("файлы совпадают с metadata в БД")
            return
        print("файлы РАСХОДЯТСЯ с metadata в БД:")
        for key in sorted(set(current) | set(from_files)):
            if current.get(key) != from_files.get(key):
                print(f"  раздел {key}")
        print("выгрузите актуальное состояние: python3 scripts/export_metadata.py")
        raise SystemExit(1)

    if args.dry_run:
        print("DRY RUN: metadata не применялись")
        return

    api("replace_metadata", json.loads(json.dumps(metadata)), ignore=("already exists",))
    print("metadata применены")


if __name__ == "__main__":
    main()