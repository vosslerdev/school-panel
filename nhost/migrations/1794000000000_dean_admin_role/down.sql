-- Откат ADR-001. Восстанавливает структуру, но не данные: учётки DEAN_ADMIN
-- удаляются (прецедент — 1793696000000_drop_login_code); группы теряют
-- привязку к деканату.

DELETE FROM "auth_session" WHERE "user_id" IN (SELECT "id" FROM "app_user" WHERE "role" = 'DEAN_ADMIN');
DELETE FROM "app_user" WHERE "role" = 'DEAN_ADMIN';

ALTER TABLE "study_group" DROP COLUMN IF EXISTS "deanery_id";
ALTER TABLE "app_user" DROP CONSTRAINT IF EXISTS "app_user_deanery_role_chk";
ALTER TABLE "app_user" DROP CONSTRAINT IF EXISTS "app_user_role_check";
ALTER TABLE "app_user"
    ADD CONSTRAINT "app_user_role_check" CHECK ("role" IN ('ADMIN', 'TEACHER'));
ALTER TABLE "app_user" DROP COLUMN IF EXISTS "deanery_id";
