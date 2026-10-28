import { requireRole } from "@/lib/require-session";
import { getAuditLog } from "@/lib/audit";
import { AUDIT_ACTION_LABEL, type AuditAction } from "@/lib/audit-shared";
import { AuditLogTable } from "@/components/AuditLogTable";

export const dynamic = "force-dynamic";

// Журнал действий: кто и что менял в системе. Только администратор —
// к таблице audit_log у роли TEACHER прав нет.
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; page?: string }>;
}) {
  await requireRole(["ADMIN", "DEAN_ADMIN"]);
  const params = await searchParams;
  const action = (params.action ?? "").slice(0, 40);
  const page = Number(params.page ?? 1);
  const data = await getAuditLog({ action, page: Number.isFinite(page) ? page : 1 });
  return (
    <AuditLogTable
      items={data.items}
      total={data.total}
      page={data.page}
      pages={data.pages}
      action={action}
      labels={AUDIT_ACTION_LABEL as Record<AuditAction, string>}
    />
  );
}