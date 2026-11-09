DROP INDEX IF EXISTS support_ticket_assignment_idx;

ALTER TABLE support_ticket
    DROP COLUMN IF EXISTS assigned_to_role,
    DROP COLUMN IF EXISTS escalated_by,
    DROP COLUMN IF EXISTS escalated_at;
