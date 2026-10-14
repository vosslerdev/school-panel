ALTER SEQUENCE app_user_id_seq RENAME TO user_id_seq;
ALTER SEQUENCE study_group_id_seq RENAME TO group_id_seq;

ALTER TABLE app_user RENAME CONSTRAINT app_user_role_check TO user_role_check;
ALTER TABLE app_user RENAME CONSTRAINT app_user_email_key TO user_email_key;
ALTER TABLE app_user RENAME CONSTRAINT app_user_pkey TO user_pkey;
ALTER TABLE study_group RENAME CONSTRAINT study_group_name_key TO group_name_key;
ALTER TABLE study_group RENAME CONSTRAINT study_group_pkey TO group_pkey;

ALTER TABLE study_group RENAME TO "group";
ALTER TABLE app_user RENAME TO "user";
