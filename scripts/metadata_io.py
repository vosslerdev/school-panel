"""Чтение и запись Hasura metadata в каталоговом формате.

Метаданные Hasura лежат в nhost/metadata в раскладке Hasura CLI: файл на
верхний раздел (allow_list.yaml, actions.yaml, …), база данных, список
отслеживаемых таблиц (tables.yaml со строками `!include`) и файл на таблицу.
Такой формат перезаливкой через Metadata API восстанавливается целиком:
вместе с таблицами уходят relationships и permissions ролей.

Зачем свой минимальный YAML: скрипты проекта работают только на стандартной
библиотеке (см. scripts/create_user.py), а PyYAML в требованиях нет.
Поддерживается ровно то подмножество, которым эти файлы записываются:
блочные отображения и списки, скаляры (пустые как [], {}), строки — как
обычные либо в двойных кавычках с JSON-экранированием — и директива
`!include`. Правьте файлы через scripts/export_metadata.py, а не руками.
"""

import json
import os
import re
import urllib.error
import urllib.request
from pathlib import Path

METADATA_DIR = Path(__file__).resolve().parent.parent / "nhost" / "metadata"
HASURA = os.environ.get("HASURA_METADATA_ENDPOINT", "http://localhost:8080/v1/metadata")
ADMIN_SECRET = os.environ.get("NHOST_ADMIN_SECRET", "nhost-admin-secret")
HEADERS = {"Content-Type": "application/json", "x-hasura-admin-secret": ADMIN_SECRET}

INCLUDE_PREFIX = "!include "

# Разделы верхнего уровня: файл → (ключи Metadata API, значения по умолчанию).
# Формат файлов повторяет раскладку Hasura CLI, поэтому в actions.yaml ключи
# «actions» и «custom_types» лежат вместе, а API принимает их по отдельности.
# Значения по умолчанию — то, чем Hasura заполняет пустой раздел.
SECTIONS: dict[str, tuple[tuple[str, ...], tuple[object, ...]]] = {
    "actions.yaml": (("actions", "custom_types"), ([], {
        "enums": [], "input_objects": [], "objects": [], "scalars": []})),
    "allow_list.yaml": (("allow_list",), ([],)),
    "api_limits.yaml": (("api_limits",), ({},)),
    "backend_configs.yaml": (("backend_configs",), ({},)),
    "cron_triggers.yaml": (("cron_triggers",), ([],)),
    "graphql_schema_introspection.yaml": (("graphql_schema_introspection",), ({"disabled_for_roles": []},)),
    "inherited_roles.yaml": (("inherited_roles",), ([],)),
    "metrics_config.yaml": (("metrics_config",), ({},)),
    "network.yaml": (("network",), ({},)),
    "opentelemetry.yaml": (("opentelemetry",), ({},)),
    "query_collections.yaml": (("query_collections",), ([],)),
    "remote_schemas.yaml": (("remote_schemas",), ([],)),
    "rest_endpoints.yaml": (("rest_endpoints",), ([],)),
}

PLAIN_KEY_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")
PLAIN_VALUE_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_ ./@+-]*$")
KEYWORDS = {
    "true", "false", "null", "yes", "no", "on", "off", "y", "n", "~", "none",
}


def api(call_type: str, args: dict, ignore: tuple[str, ...] = ()) -> dict:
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


# ---------- запись YAML ----------


def _scalar(value: object) -> str:
    if value is None:
        return "null"
    if value is True:
        return "true"
    if value is False:
        return "false"
    if isinstance(value, (int, float)):
        return repr(value)
    text = str(value)
    # Простые строки оставляем как есть — иначе diff в git нечитаем;
    # всё остальное (пустые, с двоеточием, переносами, не-ASCII-ключи) —
    # в двойных кавычках, где экранирование совпадает с JSON.
    if PLAIN_VALUE_RE.match(text) and text.lower() not in KEYWORDS and text == text.strip():
        return text
    return json.dumps(text, ensure_ascii=False)


def _key(name: object) -> str:
    text = str(name)
    return text if PLAIN_KEY_RE.match(text) else json.dumps(text, ensure_ascii=False)


def _empty(value: object) -> str:
    return "[]" if isinstance(value, list) else "{}"


def dump_yaml(value: object, indent: int = 0) -> str:
    """Сериализует значение в наше подмножество YAML с отступами по 2 пробела."""
    pad = " " * indent
    if isinstance(value, dict):
        if not value:
            return pad + "{}\n"
        out = []
        for name, item in value.items():
            if isinstance(item, (dict, list)) and item:
                out.append(f"{pad}{_key(name)}:\n{dump_yaml(item, indent + 2)}")
            elif isinstance(item, (dict, list)):
                out.append(f"{pad}{_key(name)}: {_empty(item)}\n")
            else:
                out.append(f"{pad}{_key(name)}: {_scalar(item)}\n")
        return "".join(out)
    if isinstance(value, list):
        if not value:
            return pad + "[]\n"
        out = []
        for item in value:
            if isinstance(item, (dict, list)) and item:
                body = dump_yaml(item, indent + 2)
                # Первую строку элемента поднимаем к маркеру «-»
                out.append(pad + "- " + body[indent + 2 :])
            elif isinstance(item, (dict, list)):
                out.append(f"{pad}- {_empty(item)}\n")
            else:
                out.append(f"{pad}- {_scalar(item)}\n")
        return "".join(out)
    return pad + _scalar(value) + "\n"


def write_yaml(path: Path, value: object) -> bool:
    """Записывает файл, если содержимое изменилось. True — файл обновлён."""
    path.parent.mkdir(parents=True, exist_ok=True)
    text = dump_yaml(value)
    if path.exists() and path.read_text(encoding="utf-8") == text:
        return False
    path.write_text(text, encoding="utf-8")
    return True


# ---------- чтение YAML ----------


def _split_key(line: str) -> tuple[str, str] | None:
    """Разбирает строку «key: value» или «key:» вне строковых литералов."""
    in_double = False
    in_single = False
    for i, ch in enumerate(line):
        if ch == '"' and not in_single:
            in_double = not in_double
        elif ch == "'" and not in_double:
            in_single = not in_single
        elif ch == ":" and not in_double and not in_single:
            if i + 1 == len(line) or line[i + 1] == " ":
                return line[:i].strip(), line[i + 1 :].strip()
    return None


def _parse_scalar(text: str) -> object:
    if text in ("[]", "{}"):
        return [] if text == "[]" else {}
    if text.startswith('"'):
        return json.loads(text)
    if text == "null":
        return None
    if text == "true":
        return True
    if text == "false":
        return False
    try:
        return int(text)
    except ValueError:
        pass
    try:
        return float(text)
    except ValueError:
        return text


def _lines(text: str) -> list[tuple[int, str]]:
    out = []
    for raw in text.split("\n"):
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        out.append((len(raw) - len(raw.lstrip(" ")), raw.strip()))
    return out


def _parse_block(items: list[tuple[int, str]], pos: int, indent: int) -> tuple[object, int]:
    # Файл может целиком состоять из пустого контейнера (allow_list.yaml: [])
    if items[pos][1] in ("[]", "{}"):
        return _parse_scalar(items[pos][1]), pos + 1
    if items[pos][1].startswith("- "):
        return _parse_seq(items, pos, indent)
    return _parse_map(items, pos, indent)


def _parse_map(items: list[tuple[int, str]], pos: int, indent: int) -> tuple[dict, int]:
    result: dict = {}
    while pos < len(items):
        level, line = items[pos]
        if level < indent:
            break
        if level > indent:  # не бывает: выравнивание проверяет вызывающий
            raise SystemExit(f"неверный отступ в YAML: {line!r}")
        pair = _split_key(line)
        if pair is None:
            raise SystemExit(f"ожидалась пара ключ: значение, получено {line!r}")
        name, rest = pair
        key = _parse_scalar(name)
        pos += 1
        if rest == "" and pos < len(items) and items[pos][0] > indent:
            result[key], pos = _parse_block(items, pos, items[pos][0])
        else:
            result[key] = _parse_scalar(rest)
    return result, pos


def _parse_seq(items: list[tuple[int, str]], pos: int, indent: int) -> tuple[list, int]:
    result: list = []
    while pos < len(items):
        level, line = items[pos]
        if level < indent or not line.startswith("- "):
            break
        body = line[2:].strip()
        pos += 1
        if body == "":
            if pos < len(items) and items[pos][0] > indent:
                item, pos = _parse_block(items, pos, items[pos][0])
            else:
                item = None
            result.append(item)
            continue
        pair = _split_key(body)
        # Элемент-словарь: первый ключ на строке маркера, остальные — глубже.
        if pair is not None and body[0] not in "\"'":
            nested = [(indent + 2, body)]
            while pos < len(items) and items[pos][0] > indent:
                nested.append(items[pos])
                pos += 1
            item, _ = _parse_map(nested, 0, indent + 2)
            result.append(item)
        elif body.startswith("- ") or body in ("[]", "{}"):
            # Вложенный список либо пустой контейнер
            nested = [(indent + 2, body)]
            while pos < len(items) and items[pos][0] > indent:
                nested.append(items[pos])
                pos += 1
            item, _ = _parse_block(nested, 0, indent + 2)
            result.append(item)
        else:
            result.append(_parse_scalar(body))
    return result, pos


def load_yaml(path: Path) -> object:
    """Читает файл нашего формата и подставляет `!include` (рекурсивно)."""
    raw = load_yaml_raw(path)
    return _resolve_includes(raw, path.parent)


def load_yaml_raw(path: Path) -> object:
    items = _lines(path.read_text(encoding="utf-8"))
    if not items:
        return None
    value, pos = _parse_block(items, 0, items[0][0])
    if pos != len(items):
        raise SystemExit(f"{path}: не разобран остаток файла")
    return value


def _resolve_includes(value: object, base: Path) -> object:
    if isinstance(value, dict):
        return {k: _resolve_includes(v, base) for k, v in value.items()}
    if isinstance(value, list):
        return [_resolve_includes(v, base) for v in value]
    if isinstance(value, str) and value.startswith(INCLUDE_PREFIX):
        target = (base / value[len(INCLUDE_PREFIX) :].strip()).resolve()
        if not target.exists():
            raise SystemExit(f"включаемый файл не найден: {target}")
        return load_yaml(target)
    return value


def section_defaults() -> dict:
    """Ключи Metadata API со значениями по умолчанию для пустых разделов."""
    return {
        key: default
        for keys, defaults in SECTIONS.values()
        for key, default in zip(keys, defaults)
    }


def section_values(metadata: dict) -> dict[str, object]:
    """Значения разделов в виде, пригодном для файлов (см. SECTIONS)."""
    values: dict[str, object] = {}
    for filename, (keys, defaults) in SECTIONS.items():
        parts = [metadata.get(key, default) for key, default in zip(keys, defaults)]
        values[filename] = parts[0] if len(parts) == 1 else dict(zip(keys, parts))
    return values


def normalize(metadata: dict) -> dict:
    """Достраивает пустые разделы до значений по умолчанию.

    Hasura не выгружает разделы, в которых ничего нет, а файлы держат для
    них плейсхолдеры. Без этого «в БД пусто» и «в файле плейсхолдер»
    сравнивались бы как расхождение.
    """
    result = dict(metadata)
    for key, default in section_defaults().items():
        if result.get(key) is None:
            result[key] = default
    result.setdefault("version", 3)
    return result


def read_metadata(root: Path = METADATA_DIR) -> dict:
    """Собирает metadata из каталога так же, как это делает Hasura CLI.

    Раздел, которого нет в файле или который совпадает с пустым значением
    по умолчанию, в запрос не попадает: Hasura трактует отсутствующий раздел
    как пустой, а отправлять пустой metrics_config он не умеет вовсе.
    """
    metadata: dict = {}
    for filename, (keys, defaults) in SECTIONS.items():
        path = root / filename
        value = load_yaml(path) if path.exists() else None
        if len(keys) == 1:
            if value is not None and value != defaults[0]:
                metadata[keys[0]] = value
        else:
            value = value if isinstance(value, dict) else {}
            for key, default in zip(keys, defaults):
                if key in value and value[key] != default:
                    metadata[key] = value[key]

    databases = load_yaml(root / "databases" / "databases.yaml")
    if not databases:
        raise SystemExit(f"{root}/databases/databases.yaml пуст — нечего применять")
    metadata["sources"] = databases
    version = load_yaml_raw(root / "version.yaml")
    metadata["version"] = version.get("version") if isinstance(version, dict) else version
    return metadata