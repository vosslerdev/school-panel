-- Выпуск/архивация (решение владельца 2026-10-21): система используется годами,
-- списки должны оставаться читаемыми. Статусы у группы и студента:
--
--   study_group.status: active (действует) | graduated (выпущена)
--   student.status:     active (учится)   | archived (архив: отчислён, выбыл)
--
-- Данные и отметки посещаемости не удаляются: отчёты P2 показывают историю
-- по-прежнему, по умолчанию списки и ведомости показывают только активных,
-- с явным переключателем «включая архив».

ALTER TABLE "study_group"
    ADD COLUMN "status" TEXT NOT NULL DEFAULT 'active'
    CHECK ("status" IN ('active', 'graduated'));

ALTER TABLE "student"
    ADD COLUMN "status" TEXT NOT NULL DEFAULT 'active'
    CHECK ("status" IN ('active', 'archived'));
