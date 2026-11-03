import "server-only";

import { gql, gqlAdmin } from "@/lib/graphql";
import type { Session } from "@/lib/session";

// Журнал действий пишет сервер от admin secret. Чтение идёт от роли
// пользователя: ADMIN видит всё, DEAN_ADMIN — действия учёток своего деканата.
// Ошибка записи не ломает саму операцию — она пишется в лог и глотается.

export type { AuditAction, AuditActor, AuditEntry, AuditPage } from "@/lib/audit-shared";
export { AUDIT_ACTION_LABEL, LOGIN_VIA_LABEL } from "@/lib/audit-shared";

import { AUDIT_ACTION_LABEL } from "@/lib/audit-shared";
import type { AuditActor, AuditAction, AuditEntry, AuditPage } from "@/lib/audit-shared";

export async function writeAudit(actor: AuditActor, entry: AuditEntry): Promise<void> {
  try {
    // objects принимается только списком-переменной: литерал `[$object]` с
    // одиночной переменной Constellation 0.7.1 не разбирает (проверено
    // 2026-10-14, см. AGENTS.md п.7)
    const res = await gqlAdmin<{ insert_audit_log: { returning: { id: number }[] } }>(
      `mutation Log($objects: [audit_log_insert_input!]!) {
  insert_audit_log(objects: $objects) { returning { id } }
}`,
      {
        objects: [
          {
            actor_id: actor.id,
            actor_email: actor.email,
            action: entry.action,
            entity: entry.entity ?? null,
            entity_id: entry.entityId ?? null,
            summary: entry.summary.slice(0, 500),
            meta: entry.meta ?? null,
            ip: entry.ip ?? null,
            user_agent: entry.userAgent ? entry.userAgent.slice(0, 300) : null,
            via: entry.via ?? null,
          },
        ],
      },
    );
    if (res.errors) {
      console.error("audit: не записано —", res.errors.map((e) => e.message).join("; "));
    }
  } catch (e) {
    console.error("audit: не записано —", e);
  }
}

export function sessionActor(session: Session): AuditActor {
  return { id: session.id, email: session.email };
}

export const AUDIT_PAGE_SIZE = 30;

export interface DashboardActivityItem {
  id: number;
  action: AuditAction;
  summary: string;
  actorEmail: string;
  actorName: string | null;
  ip: string | null;
  userAgent: string | null;
  via: string | null;
  createdAt: string;
}

/**
 * Последние события для виджета «Активность» на дашбордах. Читается от admin
 * secret: у роли TEACHER прав на audit_log нет, поэтому собственные действия
 * преподавателя сервер фильтрует по actor_id и отдаёт уже готовый список.
 */
export async function getDashboardActivity(
  options: { actorId?: number; limit?: number } = {},
): Promise<DashboardActivityItem[]> {
  const limit = Math.min(Math.max(options.limit ?? 30, 1), 100);
  const where = options.actorId ? { actor_id: { _eq: options.actorId } } : {};
  const res = await gqlAdmin<{
    items: {
      id: number;
      action: AuditAction;
      summary: string;
      actor_email: string;
      ip: string | null;
      user_agent: string | null;
      via: string | null;
      created_at: string;
      actor: { teacher: { name: string } | null } | null;
    }[];
  }>(
    `query DashboardActivity($where: audit_log_bool_exp!, $limit: Int!) {
  items: audit_log(where: $where, order_by: { created_at: desc }, limit: $limit) {
    id action summary actor_email ip user_agent via created_at
    actor { teacher { name } }
  }
}`,
    { where, limit },
  );
  if (res.errors) {
    console.error("audit: лента дашборда не прочитана —", res.errors.map((e) => e.message).join("; "));
    return [];
  }
  return (res.data?.items ?? []).map((r) => ({
    id: r.id,
    action: r.action,
    summary: r.summary,
    actorEmail: r.actor_email,
    actorName: r.actor?.teacher?.name ?? null,
    ip: r.ip,
    userAgent: r.user_agent,
    via: r.via,
    createdAt: r.created_at,
  }));
}

export async function getAuditLog(
  query: { action?: string; page?: number; size?: number } = {},
): Promise<AuditPage> {
  const size = query.size ?? AUDIT_PAGE_SIZE;
  const action = query.action && query.action in AUDIT_ACTION_LABEL ? query.action : null;
  const where = action ? { action: { _eq: action } } : {};
  const wanted = Math.max(1, query.page ?? 1);

  const fetchPage = async (offset: number) => {
    const data = await gql<{
      items: {
        id: number;
        action: AuditAction;
        entity: string | null;
        entity_id: number | null;
        summary: string;
        actor_email: string;
        ip: string | null;
        user_agent: string | null;
        via: string | null;
        created_at: string;
        actor: { teacher: { name: string } | null } | null;
      }[];
      total: { aggregate: { count: number } };
    }>(
      `query Log($where: audit_log_bool_exp!, $limit: Int!, $offset: Int!) {
  items: audit_log(where: $where, order_by: { created_at: desc }, limit: $limit, offset: $offset) {
    id action entity entity_id summary actor_email ip user_agent via created_at
    actor { teacher { name } }
  }
  total: audit_log_aggregate(where: $where) { aggregate { count } }
}`,
      { where, limit: size, offset },
    );
    if (data.errors) {
      throw new Error(data.errors.map((e) => e.message).join("; "));
    }
    return { items: data.data?.items ?? [], total: data.data?.total.aggregate.count ?? 0 };
  };

  let page = await fetchPage((wanted - 1) * size);
  const pages = Math.max(1, Math.ceil(page.total / size));
  if (page.items.length === 0 && wanted > 1 && page.total > 0) {
    page = await fetchPage((pages - 1) * size);
  }

  return {
    items: page.items.map((r) => ({
      id: r.id,
      action: r.action,
      entity: r.entity,
      entityId: r.entity_id,
      summary: r.summary,
      actorEmail: r.actor_email,
      actorName: r.actor?.teacher?.name ?? null,
      ip: r.ip,
      userAgent: r.user_agent,
      via: r.via,
      createdAt: r.created_at,
    })),
    total: page.total,
    page: Math.min(wanted, pages),
    pages,
  };
}