-- Одна дисциплина на название и группу; преподаватели назначаются отдельно.
-- Тип пары сохраняется из расписания (Лек, Лаб, Зач и другие значения).

CREATE TABLE discipline_teacher (
    discipline_id INTEGER NOT NULL REFERENCES discipline (id) ON DELETE CASCADE,
    teacher_id INTEGER NOT NULL REFERENCES teacher (id),
    teaches_lab BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (discipline_id, teacher_id)
);

ALTER TABLE class ADD COLUMN kind TEXT;

INSERT INTO discipline_teacher (discipline_id, teacher_id)
SELECT id, teacher_id FROM discipline;

WITH dups AS (
    SELECT name, group_id, min(id) AS keep_id
    FROM discipline
    GROUP BY name, group_id
    HAVING count(*) > 1
)
INSERT INTO discipline_teacher (discipline_id, teacher_id)
SELECT DISTINCT d.keep_id, dup.teacher_id
FROM discipline dup
JOIN dups d ON dup.name = d.name AND dup.group_id = d.group_id
WHERE dup.id <> d.keep_id
ON CONFLICT (discipline_id, teacher_id) DO NOTHING;

WITH dups AS (
    SELECT name, group_id, min(id) AS keep_id
    FROM discipline
    GROUP BY name, group_id
    HAVING count(*) > 1
)
UPDATE class c
SET discipline_id = d.keep_id,
    teacher_id = coalesce(c.teacher_id, dup.teacher_id)
FROM discipline dup
JOIN dups d ON dup.name = d.name AND dup.group_id = d.group_id
WHERE c.discipline_id = dup.id
  AND dup.id <> d.keep_id;

WITH dups AS (
    SELECT name, group_id, min(id) AS keep_id
    FROM discipline
    GROUP BY name, group_id
    HAVING count(*) > 1
)
DELETE FROM discipline dup
USING dups d
WHERE dup.name = d.name
  AND dup.group_id = d.group_id
  AND dup.id <> d.keep_id;

UPDATE class c
SET teacher_id = d.teacher_id
FROM discipline d
WHERE c.discipline_id = d.id
  AND c.teacher_id IS NULL;

ALTER TABLE discipline DROP CONSTRAINT discipline_teacher_name_group_uq;
ALTER TABLE discipline ADD CONSTRAINT discipline_name_group_uq UNIQUE (name, group_id);
