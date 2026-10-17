-- Одноразовый код входа вместо временного пароля (решение владельца 2026-10-15).
-- Администратор выдаёт преподавателю шестизначный код при создании учётной записи,
-- преподаватель входит по нему один раз и тут же задаёт себе пароль. В БД лежит
-- только sha256-хеш кода, сам код не сохраняется и показывается один раз.
--
-- password_hash становится nullable: у нового преподавателя пароля нет, пока он
-- не задал его сам после входа по коду. Вход по паролю такой учётной записи
-- отклоняется (web/app/api/auth/login), ключ входа работает как раньше.
--
-- Проверка кода и его выдача идут с сервера от admin secret (web/lib/login-codes.ts),
-- поэтому роли TEACHER права на таблицу не получают — как и teacher_login_key
-- читается только сервером, но там права ADMIN нужны админскому списку.

CREATE TABLE "login_code" (
    "id"         SERIAL PRIMARY KEY,
    "teacher_id" INTEGER NOT NULL REFERENCES "teacher" ("id") ON DELETE CASCADE,
    "code_hash"  TEXT NOT NULL,
    -- две последние цифры: подсказка в списке администратора, сам код в БД нет
    "code_tail"  TEXT NOT NULL,
    "created_by" INTEGER REFERENCES "app_user" ("id") ON DELETE SET NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at"    TIMESTAMPTZ,
    "revoked_at" TIMESTAMPTZ
);

CREATE INDEX "login_code_teacher_idx" ON "login_code" ("teacher_id");
CREATE INDEX "login_code_hash_idx" ON "login_code" ("code_hash");

ALTER TABLE "app_user" ALTER COLUMN "password_hash" DROP NOT NULL;