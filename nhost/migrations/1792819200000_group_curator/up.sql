-- Куратор группы: преподаватель, назначенный администратором, ведёт состав
-- группы (решение владельца, CHANGELOG «Запланировано»). Куратор необязателен,
-- при удалении преподавателя группа остаётся без куратора.
ALTER TABLE "study_group"
    ADD COLUMN "curator_id" INTEGER REFERENCES "teacher" ("id") ON DELETE SET NULL;
