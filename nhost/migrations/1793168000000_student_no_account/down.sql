-- Возврат невозможен автоматически: id студента после отвязки не совпадают
-- с app_user.id, обратную FK-связь восстановить нечем. Откат делается
-- вручную из бэкапа.
ALTER TABLE student ALTER COLUMN id DROP DEFAULT;
DROP SEQUENCE IF EXISTS student_id_seq;
ALTER TABLE app_user DROP CONSTRAINT IF EXISTS app_user_role_check;
ALTER TABLE app_user ADD CONSTRAINT app_user_role_check
    CHECK ("role" IN ('ADMIN', 'TEACHER', 'STUDENT'));
