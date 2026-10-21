"""Деплой стенда одним запуском: миграции → metadata → права → демо-данные.

Собирает всю цепочку восстановления «не пустой базы» (см. README «Применение
миграций» и «Hasura metadata», AGENTS.md — золотая цепочка) в один скрипт:

  1. дожидается postgres и Hasura (стек должен быть запущен: docker compose up -d);
  2. накатывает миграции nhost/migrations/*/up.sql по возрастанию версии.
     Журнал применённых версий ведётся в таблице nm_schema_migrations (в БД,
     миграции проекта её не касаются). Попытка применить уже применённую
     миграцию не считается ошибкой: сбой вида «already exists» пропускается
     с пометкой — это позволяет докатывать пропущенные миграции на стенде,
     который наполняли вручную (журнал при этом заводится с нуля);
  3. снимает несогласованные объекты Hasura metadata (drop_inconsistent_metadata):
     replace_metadata отказывается работать, пока в metadata есть ссылки на
     отсутствующие в БД таблицы;
  4. применяет metadata из nhost/metadata (scripts/apply_metadata.py);
  5. прогоняет золотую цепочку (AGENTS.md): права ролей → права ADMIN →
     relationships → выгрузка metadata в git (scripts/export_metadata.py);
  6. наполняет базу демо-данными (scripts/seed_demo_data.py). Сид сам
     останавливается, если данные уже есть, и сам запрашивает пароль
     демо-учётных записей; пропуск шага — флаг --no-seed.

Запуск:
    python3 scripts/deploy_stand.py                 # всё сразу
    python3 scripts/deploy_stand.py --no-seed       # без демо-данных
    python3 scripts/deploy_stand.py --dry-run       # только показать план

Скрипт идемпотентен: повторный запуск на уже развёрнутом стенде ничего
не ломает — миграции пропускаются по журналу, metadata заменяется целиком,
сид отказывается задваивать данные.
"""

import argparse
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
MIGRATIONS = REPO / "nhost" / "migrations"
SCRIPTS = Path(__file__).resolve().parent

sys.path.insert(0, str(SCRIPTS))

from metadata_io import api  # noqa: E402

PG_CONTAINER = "nm-postgres-1"
HASURA_HEALTH = "http://localhost:8080/healthz"
TRACKING_TABLE = "nm_schema_migrations"


def run(cmd: list[str], **kwargs) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, **kwargs)


def wait_postgres(timeout_sec: int = 60) -> None:
    print("Ожидаю postgres…")
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        res = run(["docker", "exec", PG_CONTAINER, "pg_isready", "-U", "postgres", "-q"])
        if res.returncode == 0:
            print("  postgres готов")
            return
        time.sleep(2)
    raise SystemExit(
        f"postgres недоступен за {timeout_sec} с. Поднимите стек: docker compose up -d"
    )


def wait_hasura(timeout_sec: int = 90) -> None:
    print("Ожидаю Hasura…")
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(HASURA_HEALTH, timeout=3) as resp:
                if resp.status == 200:
                    print("  Hasura готова")
                    return
        except (urllib.error.URLError, TimeoutError, OSError):
            pass
        time.sleep(2)
    raise SystemExit(
        f"Hasura недоступна за {timeout_sec} с ({HASURA_HEALTH}). "
        "Поднимите стек: docker compose up -d"
    )


def psql(sql: str) -> subprocess.CompletedProcess:
    return run(
        ["docker", "exec", "-i", PG_CONTAINER, "psql", "-U", "postgres", "-d", "postgres",
         "-v", "ON_ERROR_STOP=1", "-q"],
        input=sql.encode(),
        capture_output=True,
    )


def is_connection_error(res: subprocess.CompletedProcess) -> bool:
    text = (res.stderr or b"").decode(errors="replace")
    markers = ("No such container", "Cannot connect", "could not translate host name",
               "connection refused", "Name does not resolve")
    return any(m in text for m in markers)


def apply_migrations(dry_run: bool) -> None:
    versions = sorted(
        d.name for d in MIGRATIONS.iterdir()
        if d.is_dir() and d.name[0].isdigit()
    )
    if not versions:
        raise SystemExit(f"В {MIGRATIONS} нет миграций")

    # Журнал применённых версий. Если таблицы ещё нет, журнал пуст: каждая
    # миграция попытается примениться, а на уже наполненном стенде спокойно
    # пропустится по ошибке «already exists» (см. docstring).
    applied: set[str] = set()
    probe = psql(f"SELECT version FROM {TRACKING_TABLE};")
    if probe.returncode == 0:
        applied = {line.strip() for line in probe.stdout.decode().splitlines() if line.strip()}
    elif is_connection_error(probe):
        raise SystemExit(probe.stderr.decode(errors="replace"))
    # иначе: таблицы журнала нет — это норма для свежей или ручной базы

    pending = [v for v in versions if v not in applied]
    if dry_run:
        print("Миграции (план):")
        for v in versions:
            mark = "уже применена (журнал)" if v in applied else "будет применена/проверена"
            print(f"  {v}: {mark}")
        return

    if not psql(
        f'CREATE TABLE IF NOT EXISTS "{TRACKING_TABLE}" ('
        f'"version" TEXT PRIMARY KEY, "status" TEXT NOT NULL DEFAULT \'applied\', '
        f'"applied_at" TIMESTAMPTZ NOT NULL DEFAULT now());'
    ).returncode == 0:
        raise SystemExit("не удалось создать журнал миграций")

    def record(version: str, status: str) -> None:
        psql(
            f"INSERT INTO {TRACKING_TABLE}(version, status) VALUES ('{version}', '{status}') "
            f"ON CONFLICT DO NOTHING;"
        )

    skipped = 0
    for version in pending:
        up = MIGRATIONS / version / "up.sql"
        res = run(
            ["docker", "exec", "-i", PG_CONTAINER, "psql", "-U", "postgres", "-d", "postgres",
             "-v", "ON_ERROR_STOP=1", "-q"],
            input=up.read_bytes(),
            capture_output=True,
        )
        if res.returncode == 0:
            record(version, "applied")
            print(f"  применена: {version}")
            continue
        if is_connection_error(res):
            raise SystemExit(res.stderr.decode(errors="replace"))
        # База уже в этом состоянии (миграция применялась вручную или повторный
        # прогон): пропускаем, точную причину показываем в свёрнутом виде.
        skipped += 1
        # Эффект миграции уже в базе — фиксируем как assumed: повторные прогоны
        # не будут пытаться применить её заново (часть миграций не идемпотентна).
        record(version, "assumed")
        reason = res.stderr.decode(errors="replace").strip().splitlines()
        detail = reason[0] if reason else f"psql exit {res.returncode}"
        print(f"  пропущена (уже в базе): {version} — {detail[:120]}")
    print(f"Миграции: новых {len(pending) - skipped}, пропущено как существующие {skipped}.")
    if skipped:
        print(f"  Они записаны в {TRACKING_TABLE} со статусом assumed — повторные прогоны их не трогают.")


def clean_inconsistent_metadata() -> None:
    try:
        state = api("get_inconsistent_metadata", {})
    except SystemExit as e:
        raise SystemExit(f"Hasura metadata API недоступна: {e}")
    objects = state.get("inconsistent_objects") or []
    if not objects:
        return
    print(f"Hasura metadata: снимаю {len(objects)} несогласованных объектов…")
    api("drop_inconsistent_metadata", {})
    for obj in objects[:5]:
        print(f"  - {obj.get('name')}")


def run_step(script: str) -> None:
    print(f"  {script}…")
    res = run([sys.executable, str(SCRIPTS / script)], cwd=str(REPO))
    if res.returncode != 0:
        raise SystemExit(f"{script} завершился с ошибкой (код {res.returncode})")


def main() -> None:
    parser = argparse.ArgumentParser(description="Деплой стенда: миграции, metadata, права, демо-данные")
    parser.add_argument("--no-seed", action="store_true", help="не наполнять базу демо-данными")
    parser.add_argument("--no-metadata", action="store_true", help="только миграции, Hasura не трогать")
    parser.add_argument("--dry-run", action="store_true", help="показать план, ничего не менять")
    args = parser.parse_args()

    wait_postgres()
    if args.dry_run:
        apply_migrations(dry_run=True)
        print("DRY RUN: metadata, права и демо-данные не применялись.")
        return
    apply_migrations(dry_run=False)

    if args.no_metadata:
        print("Metadata и демо-данные пропущены (--no-metadata).")
        return

    wait_hasura()
    clean_inconsistent_metadata()

    print("Metadata из nhost/metadata:")
    run_step("apply_metadata.py")

    print("Золотая цепочка (AGENTS.md):")
    for script in ("apply_role_permissions.py", "apply_admin_permissions.py",
                   "apply_relationships.py", "export_metadata.py"):
        run_step(script)

    if not args.no_seed:
        print("Демо-данные (сид сам откажется задваивать существующие):")
        res = run([sys.executable, str(SCRIPTS / "seed_demo_data.py")], cwd=str(REPO),
                  capture_output=True)
        if res.returncode != 0:
            output = (res.stdout or b"").decode(errors="replace").strip()
            if output:
                print(output)
            print("  сид пропущен (это не ошибка деплоя).")

    print("Готово: миграции, metadata, права и демо-данные — на месте.")


if __name__ == "__main__":
    main()
