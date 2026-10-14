-- Социальный профиль пользователя: аватар (data URL), био и пожелания
-- к подаркам. Редактирует сам владелец (permissions: update своих полей).
ALTER TABLE "app_user"
    ADD COLUMN "avatar" TEXT,
    ADD COLUMN "bio" TEXT,
    ADD COLUMN "gift_prefs" TEXT;
