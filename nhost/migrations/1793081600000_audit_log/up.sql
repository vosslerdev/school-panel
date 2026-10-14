-- Журнал действий: кто и что менял в системе. Нужен для разбора инцидентов
-- и как основа для аудита при подключении внешнего поставщика идентичности
-- (Zitadel, модель B из AGENTS.md п.14 — история нужна с самого начала).
--
-- actor_id nullable: запись переживает удаление учётной записи, кто совершил
-- действие, остаётся в actor_email. Пишет только сервер (admin secret),
-- роли TEACHER/STUDENT к таблице доступа не имеют.
--
-- ip / user_agent / via заполняются на входах: администратор в «Журнале
-- действий» видит, кто, откуда и каким способом вошёл (пароль, ключ входа,
-- SSO), а не только «факт входа».
CREATE TABLE "audit_log" (
    "id" SERIAL PRIMARY KEY,
    "actor_id" INTEGER REFERENCES "app_user" ("id") ON DELETE SET NULL,
    "actor_email" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity" TEXT,
    "entity_id" INTEGER,
    "summary" TEXT NOT NULL,
    "meta" JSONB,
    "ip" TEXT,
    "user_agent" TEXT,
    "via" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX "audit_log_created_at_idx" ON "audit_log" ("created_at" DESC);
CREATE INDEX "audit_log_actor_idx" ON "audit_log" ("actor_id");
CREATE INDEX "audit_log_action_idx" ON "audit_log" ("action");

-- Тикеты поддержки: преподаватель пишет их из «Помощи», администратор
-- отвечает и закрывает в разделе «Алерты». Статусы: new — новый, in_progress —
-- в работе, resolved — решено.
CREATE TABLE "support_ticket" (
    "id" SERIAL PRIMARY KEY,
    "user_id" INTEGER NOT NULL REFERENCES "app_user" ("id") ON DELETE CASCADE,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'new' CHECK ("status" IN ('new', 'in_progress', 'resolved')),
    "admin_reply" TEXT,
    "admin_id" INTEGER REFERENCES "app_user" ("id") ON DELETE SET NULL,
    "resolved_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX "support_ticket_status_idx" ON "support_ticket" ("status", "created_at" DESC);
CREATE INDEX "support_ticket_user_idx" ON "support_ticket" ("user_id", "created_at" DESC);