-- Откат: статус-колонки удаляются вместе с информацией о выпуске/архиве.

ALTER TABLE "student" DROP COLUMN IF EXISTS "status";
ALTER TABLE "study_group" DROP COLUMN IF EXISTS "status";
