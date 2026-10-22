# Backlog — незакрытые задачи

Готовые формулировки для GitHub Issues. Каждый файл — одна задача: первая
строка `Title: …`, вторая `Labels: …`, дальше — тело issue в markdown.

## Как опубликовать в репозитории

### Вариант 1 — скрипт (рекомендуется)

Нужен Personal Access Token с правом `repo`
(GitHub → Settings → Developer settings → Tokens). Токен передаётся
переменной окружения, никуда не записывается:

```bash
export GITHUB_TOKEN=github_pat_…
python3 scripts/create_issues.py            # показать план (dry-run по умолчанию)
python3 scripts/create_issues.py --apply    # создать issues в репо из git remote
```

Скрипт идемпотентен: перед созданием сверяет заголовок с существующими
issues (открытыми и закрытыми) и пропускает дубликаты.

### Вариант 2 — вручную

GitHub → Issues → New issue: скопировать заголовок из строки `Title:` и
тело ниже. Метки создать в репо заранее (Labels → New label) либо убрать
строку `Labels:` — тогда метки проставятся вручную.

### Почему не вебхук

Вебхуки — это уведомления из GitHub наружу (о событиях в репо). Чтобы
*создавать* issues извне, используется GitHub REST API:
`POST /repos/{owner}/{repo}/issues` — именно его вызывает скрипт.

## Список

| Файл | Задача |
| --- | --- |
| `001-class-archiving.md` | Архивация пар (статус archived, действие администратора) |
| `002-student-hard-delete.md` | Полное удаление студента с отметками (ADMIN, деструктивная) |
| `003-group-graduation-bulk.md` | Выпуск группы: массовая архивация студентов |
| `004-db-backups.md` | Автоматические бэкапы PostgreSQL и восстановление |
| `005-report-periods.md` | Период в отчётах «Предметы» и «Пропуски» |
| `006-smoke-tests.md` | Автотесты критического пути |
| `007-log-cleanup.md` | Очистка audit_log и просроченных auth_session |
| `008-zitadel-rp-logout.md` | RP-logout для SSO Zitadel |
