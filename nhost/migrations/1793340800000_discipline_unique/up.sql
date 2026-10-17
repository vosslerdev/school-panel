-- Дубли дисциплин: пара (преподаватель, название, группа) должна существовать
-- в одной строке. Дубликаты создавались импортом расписания (два независимых
-- запроса сшивались по индексу массива; при несовпадении порядка существующие
-- дисциплины «не находились» и создавались заново) и гонкой «привязать группы».
--
-- Занятия переводятся на старейшую строку тройки, дубликаты удаляются,
-- дальше повтор защищён UNIQUE-ограничением.

WITH dups AS (
    SELECT teacher_id, name, group_id, min(id) AS keep_id
    FROM discipline
    GROUP BY teacher_id, name, group_id
    HAVING count(*) > 1
)
UPDATE class c
SET discipline_id = d.keep_id
FROM discipline dup
JOIN dups d
  ON dup.teacher_id = d.teacher_id
 AND dup.name = d.name
 AND dup.group_id = d.group_id
WHERE c.discipline_id = dup.id
  AND dup.id <> d.keep_id;

WITH dups AS (
    SELECT teacher_id, name, group_id, min(id) AS keep_id
    FROM discipline
    GROUP BY teacher_id, name, group_id
    HAVING count(*) > 1
)
DELETE FROM discipline dup
USING dups d
WHERE dup.teacher_id = d.teacher_id
  AND dup.name = d.name
  AND dup.group_id = d.group_id
  AND dup.id <> d.keep_id;

ALTER TABLE discipline
    ADD CONSTRAINT discipline_teacher_name_group_uq
    UNIQUE (teacher_id, name, group_id);
