-- Защита от повторного воспроизведения подписанного запроса мобильного
-- устройства (P0 п.12, решение владельца 2026-10-13).
-- Сервер хранит sha256-хеш nonce каждого запроса: попытка reuse того же
-- nonce в пределах окна подписи отклоняется. TTL двухкратный к окну
-- подписи; старые строки удаляются отложенно самим сервером.

CREATE TABLE device_nonce (
    "id"         SERIAL PRIMARY KEY,
    "nonce_hash" TEXT NOT NULL UNIQUE,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX device_nonce_expires_idx ON device_nonce (expires_at);