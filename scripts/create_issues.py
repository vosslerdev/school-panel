"""Публикует задачи из docs/backlog/*.md как GitHub Issues.

Формат файла: строка `Title: …`, строка `Labels: …` (через запятую),
дальше — тело issue. Идемпотентен: существующие issues (открытые и
закрытые) с тем же заголовком пропускаются, метки создаются при
отсутствии.

Запуск:
    gh auth login                          # один раз (интерактивно)
    python3 scripts/create_issues.py             # dry-run: показать план
    python3 scripts/create_issues.py --apply     # создать issues

Без gh (или с --engine api) — токен с правом repo:
    export GITHUB_TOKEN=github_pat_…
    python3 scripts/create_issues.py --apply --engine api

Репозиторий определяется из `git remote get-url origin`.
"""

import argparse
import json
import os
import re
import subprocess
import tempfile
import urllib.request
from pathlib import Path

BACKLOG = Path(__file__).resolve().parent.parent / "docs" / "backlog"
API = "https://api.github.com"


def repo_slug() -> str:
    url = subprocess.run(
        ["git", "remote", "get-url", "origin"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    match = re.search(r"github\.com[:/](.+?)(?:\.git)?$", url)
    if not match:
        raise SystemExit(f"не удалось определить репозиторий из {url!r}")
    return match.group(1)


def gh(args: list[str]) -> dict:
    result = subprocess.run(["gh", *args], capture_output=True, text=True)
    if result.returncode != 0:
        raise SystemExit(f"gh {' '.join(args[:2])} failed: {result.stderr.strip()[:300]}")
    out = result.stdout.strip()
    return json.loads(out) if out[:1] in ("[", "{") else {"url": out}


def gh_authenticated() -> bool:
    # rc у `gh auth status` бывает ненулевым из-за предупреждений keyring,
    # поэтому проверяем реальный вызов
    res = subprocess.run(["gh", "api", "user", "--jq", ".login"], capture_output=True, text=True)
    return res.returncode == 0


def api(method: str, path: str, token: str, payload: dict | None = None) -> dict:
    request = urllib.request.Request(
        f"{API}{path}",
        data=json.dumps(payload).encode() if payload is not None else None,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "Content-Type": "application/json",
        },
        method=method,
    )
    with urllib.request.urlopen(request) as resp:
        return json.load(resp)


def parse_issue(path: Path) -> dict | None:
    text = path.read_text(encoding="utf-8")
    title_match = re.search(r"^Title: (.+)$", text, re.M)
    if not title_match:
        print(f"  пропущен (нет Title): {path.name}")
        return None
    labels_match = re.search(r"^Labels: (.+)$", text, re.M)
    labels = [label.strip() for label in labels_match.group(1).split(",")] if labels_match else []
    body = "\n".join(
        line for line in text.splitlines() if not line.startswith(("Title:", "Labels:"))
    ).strip()
    return {"title": title_match.group(1).strip(), "labels": labels, "body": body}


def main() -> None:
    parser = argparse.ArgumentParser(description="Публикация docs/backlog как GitHub Issues")
    parser.add_argument("--apply", action="store_true", help="создать issues (без флага — только план)")
    parser.add_argument(
        "--engine",
        choices=["gh", "api"],
        default=None,
        help="gh — через GitHub CLI (по умолчанию, если авторизован), api — по токену",
    )
    args = parser.parse_args()

    engine = args.engine
    if engine is None:
        engine = "gh" if gh_authenticated() else "api"
    token = ""
    if engine == "api":
        token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN") or ""
        if not token:
            raise SystemExit("для --engine api нужен токен: export GITHUB_TOKEN=… (право repo)")

    slug = repo_slug()
    files = sorted(BACKLOG.glob("*.md"))
    files = [f for f in files if f.name != "README.md"]

    existing: set[str] = set()
    if args.apply:
        if engine == "gh":
            for item in gh(["issue", "list", "--repo", slug, "--state", "all", "--limit", "500", "--json", "title"]):
                existing.add(item["title"])
        else:
            page = 1
            while True:
                batch = api("GET", f"/repos/{slug}/issues?state=all&per_page=100&page={page}", token)
                if not batch:
                    break
                existing.update(i["title"] for i in batch if "pull_request" not in i)
                page += 1

    issues = [parsed for f in files if (parsed := parse_issue(f)) is not None]
    all_labels = sorted({label for issue in issues for label in issue["labels"]})

    if args.apply and engine == "gh":
        for label in all_labels:
            # --force: существующая метка обновится, отсутствующая создастся
            subprocess.run(
                ["gh", "label", "create", label, "--repo", slug, "--force"],
                capture_output=True,
                text=True,
            )

    created = skipped = 0
    for issue in issues:
        status = "дубликат, пропущен" if issue["title"] in existing else "БУДЕТ СОЗДАН"
        print(f"  [{status}] {issue['title']}")
        if issue["title"] in existing:
            skipped += 1
            continue
        if not args.apply:
            continue
        if engine == "gh":
            with tempfile.NamedTemporaryFile("w", suffix=".md", delete=False, encoding="utf-8") as tmp:
                tmp.write(issue["body"])
                body_file = tmp.name
            label_args: list[str] = []
            for label in issue["labels"]:
                label_args += ["--label", label]
            result = subprocess.run(
                ["gh", "issue", "create", "--repo", slug, "--title", issue["title"], "--body-file", body_file, *label_args],
                capture_output=True,
                text=True,
            )
            os.unlink(body_file)
            if result.returncode != 0:
                raise SystemExit(f"gh issue create failed: {result.stderr.strip()[:300]}")
            print(f"    → {result.stdout.strip()}")
        else:
            api("POST", f"/repos/{slug}/issues", token, {"title": issue["title"], "body": issue["body"], "labels": issue["labels"]})
        created += 1

    mode = "создано" if args.apply else "план (запустите с --apply)"
    print(f"{mode}: {created}, дубликатов пропущено: {skipped}, всего файлов: {len(files)}")


if __name__ == "__main__":
    main()
