ALTER TABLE support_ticket
    ADD COLUMN assigned_to_role TEXT NOT NULL DEFAULT 'DEAN_ADMIN'
        CHECK (assigned_to_role IN ('DEAN_ADMIN', 'ADMIN')),
    ADD COLUMN escalated_by INTEGER REFERENCES app_user (id) ON DELETE SET NULL,
    ADD COLUMN escalated_at TIMESTAMPTZ;

-- Обращения администраторов и тикеты, которые уже обработал глобальный
-- администратор, относятся к очереди ADMIN, а не возвращаются в деканат.
UPDATE support_ticket t
SET assigned_to_role = 'ADMIN'
FROM app_user u
WHERE u.id = t.user_id
  AND u.role IN ('DEAN_ADMIN', 'ADMIN');

UPDATE support_ticket t
SET assigned_to_role = 'ADMIN'
FROM app_user u
WHERE u.id = COALESCE(t.claimed_by, t.admin_id)
  AND u.role = 'ADMIN';

CREATE INDEX support_ticket_assignment_idx
    ON support_ticket (assigned_to_role, status, created_at DESC);
