-- Привязка устройств преподавателя (мобильный клиент, P0 п.11).
-- Приглашение: администратор генерирует шестизначный одноразовый код,
-- хранится только его хеш. После успешной привязки запись помечается
-- использованной и создаётся строка в device (device_uid + открытый ключ).
--
-- Рабочие допущения протокола (P0 п.12, подлежат согласованию):
-- код живёт 15 минут и одноразовый; одно устройство на преподавателя
-- (device.id = teacher.id по исходной схеме).

CREATE TABLE device_invitation (
    "id"         SERIAL PRIMARY KEY,
    "teacher_id" INTEGER NOT NULL REFERENCES teacher ("id"),
    "code_hash"  TEXT NOT NULL UNIQUE,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at"    TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX device_invitation_teacher_idx ON device_invitation ("teacher_id");
