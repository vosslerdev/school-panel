-- Технические FK приводятся к безопасному поведению при удалении профиля.
-- Учебные данные (discipline → teacher) остаются без каскада сознательно:
-- удаление преподавателя с дисциплинами должно быть запрещено явно
-- (см. проверку в web/app/api/entities/[entity]/route.ts).

ALTER TABLE device
    DROP CONSTRAINT device_id_fkey,
    ADD CONSTRAINT device_id_fkey
        FOREIGN KEY ("id") REFERENCES "teacher" ("id") ON DELETE CASCADE;

-- Деканат обязателен: кафедра ссылается на деканат, FK без каскада — оставляем.
-- Руководитель преподавателя: при удалении руководителя ссылку обнуляем.
ALTER TABLE teacher
    DROP CONSTRAINT teacher_superior_id_fkey,
    ADD CONSTRAINT teacher_superior_id_fkey
        FOREIGN KEY ("superior_id") REFERENCES "teacher" ("id") ON DELETE SET NULL;

-- Ключ входа выдал администратор: при удалении админа сохраняем ключи без автора.
ALTER TABLE teacher_login_key
    DROP CONSTRAINT teacher_login_key_created_by_fkey,
    ADD CONSTRAINT teacher_login_key_created_by_fkey
        FOREIGN KEY ("created_by") REFERENCES app_user ("id") ON DELETE SET NULL;