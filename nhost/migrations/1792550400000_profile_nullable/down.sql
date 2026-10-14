-- Возврат: пустые значения заменяем на пустые строки перед уплотнением.
UPDATE teacher SET academic_degree = '' WHERE academic_degree IS NULL;
UPDATE teacher SET academic_title = '' WHERE academic_title = '';

ALTER TABLE teacher
    ALTER COLUMN academic_degree SET NOT NULL,
    ALTER COLUMN academic_title SET NOT NULL;
