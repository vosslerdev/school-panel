"""Выгружает Hasura metadata в nhost/metadata — источник правды в git.

Зачем: таблицы проекта, relationships и permissions ролей создаются скриптами
(scripts/retrack_tables.py, apply_relationships.py, apply_*_permissions.py) и
живут в БД Hasura. Без выгрузки перезаливка metadata из репозитория стирает
права ролей (см. CHANGELOG, «Выявлено»).

Запуск (стек должен быть запущен):
    python3 scripts/export_metadata.py           # выгрузить и показать сводку
    python3 scripts/export_metadata.py --prune   # удалить осиротевшие файлы

Обратная операция — scripts/apply_metadata.py. Файлы не правят руками: формат
держит минимальный YAML-сериализатор из scripts/metadata_io.py, а раскладка
со включениями (`!include`) совпадает с раскладкой Hasura CLI.
"""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from metadata_io import METADATA_DIR, api, section_values, write_yaml  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Выгрузка Hasura metadata в nhost/metadata")
    parser.add_argument("--dir", default=str(METADATA_DIR), help="каталог metadata (по умолчанию nhost/metadata)")
    parser.add_argument("--prune", action="store_true",
                        help="удалить файлы таблиц, которых больше нет в metadata")
    args = parser.parse_args()

    root = Path(args.dir)
    metadata = api("export_metadata", {})

    changed: list[Path] = []
    if write_yaml(root / "version.yaml", {"version": metadata.get("version", 3)}):
        changed.append(root / "version.yaml")

    # --- разделы верхнего уровня (allow_list, actions, …) ---
    for filename, value in section_values(metadata).items():
        path = root / filename
        if write_yaml(path, value):
            changed.append(path)

    # --- источники: определение источника + файлы отслеживаемых таблиц ---
    databases = []
    table_count = 0
    exported_files: set[Path] = set()
    for source in metadata.get("sources", []):
        tables_dir = root / "databases" / source["name"] / "tables"
        includes = []
        for entry in source.get("tables", []):
            name = entry["table"]["name"]
            # По таблице — отдельный файл: в diff видно, какие права изменились
            path = tables_dir / f"{name}.yaml"
            if write_yaml(path, entry):
                changed.append(path)
            exported_files.add(path)
            includes.append(f"!include {name}.yaml")
            table_count += 1

        tables_yaml = tables_dir / "tables.yaml"
        if write_yaml(tables_yaml, includes):
            changed.append(tables_yaml)
        exported_files.add(tables_yaml)

        source_def = {k: v for k, v in source.items() if k != "tables"}
        source_def["tables"] = f"!include {source['name']}/tables/tables.yaml"
        databases.append(source_def)

    databases_yaml = root / "databases" / "databases.yaml"
    if write_yaml(databases_yaml, databases):
        changed.append(databases_yaml)
    print(f"выгружено: источников {len(databases)}, таблиц {table_count}")
    if changed:
        print("обновлены файлы:")
        for path in changed:
            print("  " + str(path.relative_to(root)))
    else:
        print("файлы не изменились")

    if args.prune:
        # Удаляются только файлы таблиц: databases.yaml и tables.yaml в
        # список устаревших не попадают (это точка входа метаданных).
        stale = [
            path
            for path in sorted((root / "databases").glob("*/tables/*.yaml"))
            if path.name != "tables.yaml" and path not in exported_files
        ]
        for path in stale:
            path.unlink()
            print("  удалён устаревший " + str(path.relative_to(root)))
        if not stale:
            print("  устаревших файлов нет")


if __name__ == "__main__":
    main()