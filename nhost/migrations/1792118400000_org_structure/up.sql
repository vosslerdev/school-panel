-- Оргструктура и метаданные профиля.
-- Рабочие допущения по структуре (подлежат подтверждению владельцем модели):
-- 1) деканат (deanery) — самостоятельная сущность с аудиторией и телефоном;
-- 2) кафедра (department) относится к деканату;
-- 3) преподаватель относится к кафедре и имеет непосредственного
--    руководителя (ссылка на другого преподавателя), телефон и кабинет;
-- 4) студент имеет контактный телефон.

CREATE TABLE deanery (
    "id"    SERIAL PRIMARY KEY,
    "name"  TEXT NOT NULL UNIQUE,
    "room"  TEXT,
    "phone" TEXT
);

CREATE TABLE department (
    "id"         SERIAL PRIMARY KEY,
    "name"       TEXT NOT NULL UNIQUE,
    "deanery_id" INTEGER NOT NULL REFERENCES deanery ("id")
);

ALTER TABLE teacher
    ADD COLUMN "department_id" INTEGER REFERENCES department ("id"),
    ADD COLUMN "superior_id"   INTEGER REFERENCES teacher ("id"),
    ADD COLUMN "phone"         TEXT,
    ADD COLUMN "office"        TEXT;

ALTER TABLE student
    ADD COLUMN "phone" TEXT;
