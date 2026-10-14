ALTER TABLE device
    DROP CONSTRAINT device_id_fkey,
    ADD CONSTRAINT device_id_fkey
        FOREIGN KEY ("id") REFERENCES "teacher" ("id");

ALTER TABLE teacher
    DROP CONSTRAINT teacher_superior_id_fkey,
    ADD CONSTRAINT teacher_superior_id_fkey
        FOREIGN KEY ("superior_id") REFERENCES "teacher" ("id");

ALTER TABLE teacher_login_key
    DROP CONSTRAINT teacher_login_key_created_by_fkey,
    ADD CONSTRAINT teacher_login_key_created_by_fkey
        FOREIGN KEY ("created_by") REFERENCES app_user ("id");
