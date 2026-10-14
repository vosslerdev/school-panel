-- Авторизация веб-клиента: сессии refresh-токенов.
-- Access-токен — JWT (короткоживущий, подписывается ключом JWT_SECRET),
-- refresh-токен — непрозрачная случайная строка, в БД хранится только
-- sha256-хеш: отзыв сессии возможен, утечка БД не даёт войти.

CREATE TABLE auth_session (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES app_user ("id") ON DELETE CASCADE,
    token_hash  TEXT NOT NULL UNIQUE,
    user_agent  TEXT,
    ip          TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ NOT NULL,
    revoked_at  TIMESTAMPTZ
);

CREATE INDEX auth_session_user_id_idx ON auth_session ("user_id");
CREATE INDEX auth_session_expires_at_idx ON auth_session ("expires_at");
