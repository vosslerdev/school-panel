-- Откат восстанавливает структуру таблицы кодов первого входа, но не данные:
-- выданные и использованные коды не сохранились (в БД лежали только хеши).
-- Для возврата функциональности нужен код из истории git (миграция
-- 1793254400000_login_code и web/lib/login-codes.ts).

CREATE TABLE IF NOT EXISTS "login_code" (
    "id"         SERIAL PRIMARY KEY,
    "teacher_id" INTEGER NOT NULL REFERENCES "teacher" ("id") ON DELETE CASCADE,
    "code_hash"  TEXT NOT NULL,
    "code_tail"  TEXT NOT NULL,
    "created_by" INTEGER REFERENCES "app_user" ("id") ON DELETE SET NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at"    TIMESTAMPTZ,
    "revoked_at" TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS "login_code_teacher_idx" ON "login_code" ("teacher_id");
CREATE INDEX IF NOT EXISTS "login_code_hash_idx" ON "login_code" ("code_hash");
