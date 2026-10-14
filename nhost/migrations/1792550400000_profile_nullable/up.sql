-- Профильные поля, опознаваемые как «не задано» в интерфейсе, допускают NULL:
-- отправка пустого значения из формы не должна ронять мутацию.
-- Рабочее допущение: форма трактует NULL как «не указано».

ALTER TABLE teacher
    ALTER COLUMN academic_degree DROP NOT NULL,
    ALTER COLUMN academic_title DROP NOT NULL;
