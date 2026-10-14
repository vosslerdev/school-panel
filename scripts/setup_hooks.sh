#!/bin/sh
# Подключает проверки перед коммитом (.githooks/pre-commit) в этот репозиторий.
# Запускать один раз после клона: bash scripts/setup_hooks.sh
set -e

ROOT=$(git rev-parse --show-toplevel)
cd "$ROOT"

chmod +x .githooks/pre-commit
git config core.hooksPath .githooks

echo "core.hooksPath = $(git config core.hooksPath)"
echo "Хук pre-commit подключён: pnpm check в web/ перед каждым коммитом."