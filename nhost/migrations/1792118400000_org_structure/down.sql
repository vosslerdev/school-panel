ALTER TABLE student DROP COLUMN "phone";

ALTER TABLE teacher
    DROP COLUMN "office",
    DROP COLUMN "phone",
    DROP COLUMN "superior_id",
    DROP COLUMN "department_id";

DROP TABLE department;
DROP TABLE deanery;
