-- Роль «администратор деканата» (ADR docs/adr/001-dean-admin-role.md,
-- решения владельца 2026-10-27). Учётка DEAN_ADMIN привязана ровно к одному
-- деканату; группы получают деканат, через который выводятся студенты,
-- дисциплины и занятия деканата. Колонка study_group.deanery_id пока
-- nullable: существующие группы привязываются администратором, затем
-- миграция 1794100000000 ставит NOT NULL.

ALTER TABLE "app_user"
    ADD COLUMN "deanery_id" INTEGER REFERENCES "deanery" ("id");

ALTER TABLE "study_group"
    ADD COLUMN "deanery_id" INTEGER REFERENCES "deanery" ("id");

ALTER TABLE "app_user" DROP CONSTRAINT "app_user_role_check";
ALTER TABLE "app_user"
    ADD CONSTRAINT "app_user_role_check" CHECK (
        "role" IN ('ADMIN', 'TEACHER', 'DEAN_ADMIN')
    );
ALTER TABLE "app_user"
    ADD CONSTRAINT "app_user_deanery_role_chk" CHECK (
        ("role" = 'DEAN_ADMIN' AND "deanery_id" IS NOT NULL)
        OR ("role" <> 'DEAN_ADMIN' AND "deanery_id" IS NULL)
    );
