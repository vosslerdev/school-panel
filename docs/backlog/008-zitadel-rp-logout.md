Title: RP-logout для SSO Zitadel (выход завершает сессию в Zitadel)
Labels: enhancement, sso

## Сейчас

Logout в веб-клиенте убивает локальную пару токенов, но сессия в Zitadel
остаётся живой: повторный «Войти через корпоративный аккаунт» проходит без
ввода пароля. AGENTS.md п.14 помечает это открытым вопросом.

## Предложение

После локального logout выполнять redirect на
`end_session_endpoint` из discovery Zitadel с `id_token` и
`post_logout_redirect_uri` (зарегистрировать URI в приложении Zitadel).

## Критерии приёмки

- [ ] после logout повторный SSO-вход требует авторизации в Zitadel;
- [ ] локальный fallback-вход по паролю/ключу не затрагивается;
- [ ] при недоступности Zitadel logout деградирует в локальный.
