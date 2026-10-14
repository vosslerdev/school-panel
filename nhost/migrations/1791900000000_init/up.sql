-- Первичная схема системы учёта посещаемости.
-- Модель данных задана владельцем проекта; дополнительные ограничения сверх
-- указанного маркированы комментарием и подлежат подтверждению.

CREATE TABLE "user" (
    "id"            SERIAL PRIMARY KEY,
    "email"         TEXT NOT NULL UNIQUE,
    "password_hash" TEXT NOT NULL,
    "role"          TEXT NOT NULL CHECK ("role" IN ('ADMIN', 'TEACHER'))
);

CREATE TABLE "group" (
    "id"   SERIAL PRIMARY KEY,
    "name" TEXT NOT NULL UNIQUE,
    "year" INTEGER NOT NULL
);

CREATE TABLE "teacher" (
    "id"              INTEGER PRIMARY KEY REFERENCES "user" ("id"),
    "name"            TEXT NOT NULL,
    "position"        TEXT NOT NULL,
    "academic_degree" TEXT NOT NULL,
    "academic_title"  TEXT NOT NULL
);

CREATE TABLE "student" (
    "id"       INTEGER PRIMARY KEY REFERENCES "user" ("id"),
    "name"     TEXT NOT NULL,
    "group_id" INTEGER NOT NULL REFERENCES "group" ("id")
);

CREATE TABLE "device" (
    "id"        INTEGER PRIMARY KEY REFERENCES "teacher" ("id"),
    "device_uid" TEXT NOT NULL UNIQUE,
    "open_key"  TEXT NOT NULL
);

CREATE TABLE "discipline" (
    "id"         SERIAL PRIMARY KEY,
    "name"       TEXT NOT NULL,
    "teacher_id" INTEGER NOT NULL REFERENCES "teacher" ("id"),
    "group_id"   INTEGER NOT NULL REFERENCES "group" ("id")
);

CREATE TABLE "class" (
    "id"            SERIAL PRIMARY KEY,
    "discipline_id" INTEGER NOT NULL REFERENCES "discipline" ("id"),
    "date"          DATE NOT NULL,
    "time_start"    TIME NOT NULL,
    "time_end"      TIME NOT NULL,
    "room"          TEXT NOT NULL
);

CREATE TABLE "status" (
    "id"         SERIAL PRIMARY KEY,
    "student_id" INTEGER NOT NULL REFERENCES "student" ("id"),
    "class_id"   INTEGER NOT NULL REFERENCES "class" ("id"),
    "present"    BOOLEAN NOT NULL,
    -- Подтвердить: требование уникальности одной записи посещения на пару студент-занятие
    -- в исходное ТЗ не входит и введено как рабочее допущение.
    CONSTRAINT "status_student_class_uq" UNIQUE ("student_id", "class_id")
);
