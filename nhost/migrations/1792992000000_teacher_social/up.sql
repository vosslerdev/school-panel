-- Социальный профиль преподавателя: аватар, био и пожелания к подаркам
-- живут в профиле (teacher), а не в учётной записи — их читает список
-- «Все преподаватели» и отчёты. Значения, сохранённые ранее в app_user,
-- переносятся; колонки app_user остаются (используются администратором).
ALTER TABLE "teacher"
    ADD COLUMN "avatar" TEXT,
    ADD COLUMN "bio" TEXT,
    ADD COLUMN "gift_prefs" TEXT;

UPDATE "teacher" t
SET avatar = u.avatar,
    bio = u.bio,
    gift_prefs = u.gift_prefs
FROM app_user u
WHERE t.id = u.id
  AND (u.avatar IS NOT NULL OR u.bio IS NOT NULL OR u.gift_prefs IS NOT NULL);
