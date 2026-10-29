-- Объединённые дисциплины и прежние значения class.teacher_id из дублей
-- восстанавливаются только из резервной копии.

ALTER TABLE discipline DROP CONSTRAINT IF EXISTS discipline_name_group_uq;
DROP TABLE IF EXISTS discipline_teacher;
ALTER TABLE class DROP COLUMN IF EXISTS kind;
ALTER TABLE discipline ADD CONSTRAINT discipline_teacher_name_group_uq UNIQUE (teacher_id, name, group_id);
