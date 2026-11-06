ALTER TABLE teacher
    DROP CONSTRAINT teacher_id_fkey,
    ADD CONSTRAINT teacher_id_fkey
        FOREIGN KEY (id) REFERENCES app_user (id) ON DELETE CASCADE;

ALTER TABLE device_invitation
    DROP CONSTRAINT device_invitation_teacher_id_fkey,
    ADD CONSTRAINT device_invitation_teacher_id_fkey
        FOREIGN KEY (teacher_id) REFERENCES teacher (id) ON DELETE CASCADE;
