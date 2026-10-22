-- Откат: собственный преподаватель и причины замен у пар удаляются,
-- пары снова ведутся исключительно владельцами дисциплин.

ALTER TABLE "class" DROP COLUMN IF EXISTS "substitution_reason";
ALTER TABLE "class" DROP COLUMN IF EXISTS "teacher_id";
