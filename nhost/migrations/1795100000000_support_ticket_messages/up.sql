CREATE TABLE support_ticket_message (
    id SERIAL PRIMARY KEY,
    ticket_id INTEGER NOT NULL REFERENCES support_ticket (id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES app_user (id) ON DELETE SET NULL,
    body TEXT NOT NULL CHECK (length(btrim(body)) > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX support_ticket_message_ticket_idx
    ON support_ticket_message (ticket_id, created_at, id);

INSERT INTO support_ticket_message (ticket_id, user_id, body, created_at)
SELECT t.id, t.admin_id, t.admin_reply, t.updated_at
FROM support_ticket t
WHERE t.admin_reply IS NOT NULL
  AND length(btrim(t.admin_reply)) > 0;
