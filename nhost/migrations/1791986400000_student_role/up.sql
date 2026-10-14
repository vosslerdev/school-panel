-- Рабочее допущение, подлежащее подтверждению владельцем модели:
-- student.id ссылается на user.id, но исходный CHECK допускал только
-- роли ADMIN и TEACHER, что делает создание студентов невозможным.
-- Добавлена роль STUDENT для учётных записей студентов.

ALTER TABLE "user" DROP CONSTRAINT "user_role_check";
ALTER TABLE "user" ADD CONSTRAINT "user_role_check"
    CHECK ("role" IN ('ADMIN', 'TEACHER', 'STUDENT'));
