-- Ключ входа преподавателя (AGENTS.md п.13): промежуточный способ входа вместо SSO.
-- Администратор выдаёт ключ, ключ показывается один раз и действует 30 дней;
-- в БД хранится только sha256-хеш, сам ключ не сохраняется.

CREATE TABLE teacher_login_key (
    id           SERIAL PRIMARY KEY,
    teacher_id   INTEGER NOT NULL REFERENCES teacher ("id") ON DELETE CASCADE,
    key_hash     TEXT NOT NULL UNIQUE,
    -- первая группа ключа (4 символа) для поиска кандидатов вместо полного перебора
    key_prefix   TEXT NOT NULL,
    issued_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at   TIMESTAMPTZ NOT NULL,
    revoked_at   TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    created_by   INTEGER REFERENCES app_user ("id")
);

CREATE INDEX teacher_login_key_teacher_idx ON teacher_login_key ("teacher_id");
CREATE INDEX teacher_login_key_prefix_idx ON teacher_login_key ("key_prefix");