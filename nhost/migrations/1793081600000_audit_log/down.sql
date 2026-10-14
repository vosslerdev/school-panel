DROP INDEX IF EXISTS "support_ticket_user_idx";
DROP INDEX IF EXISTS "support_ticket_status_idx";
DROP TABLE IF EXISTS "support_ticket";
DROP INDEX IF EXISTS "audit_log_action_idx";
DROP INDEX IF EXISTS "audit_log_actor_idx";
DROP INDEX IF EXISTS "audit_log_created_at_idx";
DROP TABLE IF EXISTS "audit_log";