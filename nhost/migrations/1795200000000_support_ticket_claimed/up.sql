ALTER TABLE support_ticket
    ADD COLUMN claimed_by INTEGER REFERENCES app_user (id) ON DELETE SET NULL,
    ADD COLUMN claimed_at TIMESTAMPTZ;

-- Существующие обработанные обращения считаем взятыми тем, кто отвечал;
-- точного момента взятия у истории нет — берём время последнего обновления.
UPDATE support_ticket
SET claimed_by = admin_id,
    claimed_at = updated_at
WHERE admin_id IS NOT NULL;
