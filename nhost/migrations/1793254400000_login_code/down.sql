-- Откат: коды исчезают, пароль снова обязателен. Учётные записи без пароля
-- (вошедшие по коду и не задавшие пароль) получают заглушку — такой хеш не
-- соответствует ни одному паролю, вход по паролю для них невозможен.
UPDATE "app_user" SET "password_hash" = 'no-password' WHERE "password_hash" IS NULL;

DROP INDEX IF EXISTS "login_code_hash_idx";
DROP INDEX IF EXISTS "login_code_teacher_idx";
DROP TABLE IF EXISTS "login_code";

ALTER TABLE "app_user" ALTER COLUMN "password_hash" SET NOT NULL;