-- Студенты не имеют учётных записей: по ТЗ клиентами системы являются только
-- преподаватели (веб/мобильный) и администратор (веб). Студент — учебная
-- запись профиля: без почты, без пароля, без входа.
--
-- До этого момента student.id ссылался на app_user.id (учётка создавалась
-- вместе с профилем). Разрываем связь и даём профилю собственный счётчик
-- идентификаторов: создание студента больше не создаёт строку в app_user.

-- 1. Профиль студента отвязывается от учётной записи и получает свой id.
ALTER TABLE student DROP CONSTRAINT student_id_fkey;
CREATE SEQUENCE student_id_seq OWNED BY student.id;
SELECT setval('student_id_seq', COALESCE((SELECT MAX(id) FROM student), 1));
ALTER TABLE student ALTER COLUMN id SET DEFAULT nextval('student_id_seq');

-- 2. Учётные записи студентов удаляются. Каскады снимают их сессии и тикеты;
--    записи журнала действий переживают удаление (actor_id -> NULL, email хранится).
DELETE FROM app_user WHERE role = 'STUDENT';

-- 3. Роль STUDENT больше не существует: войти может только ADMIN/TEACHER.
ALTER TABLE app_user DROP CONSTRAINT app_user_role_check;
ALTER TABLE app_user ADD CONSTRAINT app_user_role_check
    CHECK ("role" IN ('ADMIN', 'TEACHER'));
