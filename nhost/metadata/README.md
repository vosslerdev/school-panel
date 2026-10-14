# Hasura metadata

В выбранном локальном Nhost-режиме Hasura управляет metadata, а Constellation
обслуживает клиентский GraphQL API.

Каталог — источник правды: здесь лежат отслеживаемые таблицы проекта,
relationships и permissions ролей `ADMIN`, `TEACHER`, `STUDENT`. Раскладка
повторяет формат Hasura CLI (файл на раздел, файл на таблицу, включения
`!include`), поэтому каталог восстанавливается целиком:

```bash
python3 scripts/export_metadata.py            # выгрузить из БД Hasura в файлы
python3 scripts/apply_metadata.py --dry-run   # показать, что лежит в файлах
python3 scripts/apply_metadata.py --check     # сравнить файлы с БД Hasura
python3 scripts/apply_metadata.py             # загрузить файлы в стенд
```

Порядок после пересоздания стенда: миграции (`nhost/migrations`) →
`apply_metadata.py`. Права ролей после этого соответствуют зафиксированным в
репозитории; скрипты `scripts/apply_*_permissions.py` их пересоздают заново,
если нужно применить новые правила.

Файлы не правят руками: их формат держит минимальный YAML-сериализатор из
`scripts/metadata_io.py`. После ручной правки Hasura её не переживёт — внесите
изменение в скрипты и снова выгрузите metadata.

Файлы `databases/default/tables/auth_*.yaml` и `storage_*.yaml` — остаток
каркаса Nhost CLI. В этом стеке служебные таблицы Nhost не создаются миграциями
и Hasura их не отслеживает, поэтому в `tables.yaml` они не включены. Убрать их
можно так: `python3 scripts/export_metadata.py --prune`.

Не добавляйте права или claims, предполагая не утверждённую модель мобильной
авторизации.