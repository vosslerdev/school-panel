-- Переименование таблиц с зарезервированными именами SQL:
-- генератор delete-мутаций Constellation 0.7.1 не экранирует
-- идентификаторы, из-за чего delete на "user"/"group" падал.
-- Переименования согласованы с владельцем проекта.

ALTER TABLE "user" RENAME TO app_user;
ALTER TABLE "group" RENAME TO study_group;

-- Гигиена имён: PK/unique-констрейнты и секвенции, унаследовавшие старые префиксы.
ALTER TABLE app_user RENAME CONSTRAINT user_pkey TO app_user_pkey;
ALTER TABLE app_user RENAME CONSTRAINT user_email_key TO app_user_email_key;
ALTER TABLE app_user RENAME CONSTRAINT user_role_check TO app_user_role_check;
ALTER TABLE study_group RENAME CONSTRAINT group_pkey TO study_group_pkey;
ALTER TABLE study_group RENAME CONSTRAINT group_name_key TO study_group_name_key;

ALTER SEQUENCE user_id_seq RENAME TO app_user_id_seq;
ALTER SEQUENCE group_id_seq RENAME TO study_group_id_seq;
