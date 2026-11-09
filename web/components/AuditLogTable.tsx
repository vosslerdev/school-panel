import Link from "next/link";
import { History, LogIn, Monitor, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Pager } from "@/components/Pager";
import { LOGIN_VIA_LABEL, type AuditAction, type AuditPage } from "@/lib/audit-shared";

const ACTION_BADGE: Record<AuditAction, "default" | "secondary" | "destructive" | "outline"> = {
  create: "default",
  update: "secondary",
  delete: "destructive",
  password_reset: "destructive",
  password_change: "secondary",
  key_issue: "default",
  key_revoke: "outline",
  code_issue: "default",
  code_revoke: "outline",
  device_invite: "default",
  device_revoke: "outline",
  import: "secondary",
  class_create: "secondary",
  class_update: "secondary",
  class_delete: "destructive",
  report_export: "secondary",
  profile_update: "secondary",
  login: "outline",
  logout: "outline",
  escalate: "secondary",
};

/** «браузер на ОС» из user-agent: полную строку показываем в подсказке. */
function shortAgent(ua: string | null): string {
  if (!ua) return "";
  const os = /Windows NT/.test(ua)
    ? "Windows"
    : /Mac OS X|Macintosh/.test(ua)
      ? "macOS"
      : /Android/.test(ua)
        ? "Android"
        : /iPhone|iPad/.test(ua)
          ? "iOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /YaBrowser/.test(ua)
        ? "Яндекс"
        : /Firefox\//.test(ua)
          ? "Firefox"
          : /Chrome\//.test(ua)
            ? "Chrome"
            : /Safari\//.test(ua)
              ? "Safari"
              : "";
  return [browser, os].filter(Boolean).join(", ");
}

function formatTime(value: string): string {
  const d = new Date(value);
  return d.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function filterHref(action: string): string {
  return action ? `/admin/audit?action=${encodeURIComponent(action)}` : "/admin/audit";
}

/** Журнал действий администратора: кто, что и когда менял. */
export function AuditLogTable({
  items,
  total,
  page,
  pages,
  action,
  labels,
}: {
  items: AuditPage["items"];
  total: number;
  page: number;
  pages: number;
  action: string;
  labels: Record<string, string>;
}) {
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="text-base font-semibold">Журнал действий</h2>
        <p className="text-sm text-muted-foreground">
          {action
            ? `Записей с действием «${labels[action] ?? action}»: ${total}.`
            : `Всего записей: ${total}.`}{" "}
          Пишет сервер автоматически при создании, изменении и удалении данных, выдаче ключей
          и устройств, сбросе пароля, импорте и входах.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Link
          href={filterHref("")}
          aria-current={action ? undefined : "page"}
          className={`rounded-full border px-3 py-1 text-sm transition-colors ${
            action
              ? "text-muted-foreground hover:bg-accent hover:text-foreground"
              : "border-primary bg-primary text-primary-foreground"
          }`}
        >
          Все
        </Link>
        {(Object.keys(labels) as AuditAction[]).map((a) => (
          <Link
            key={a}
            href={filterHref(a)}
            aria-current={action === a ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${
              action === a
                ? "border-primary bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {labels[a]}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia>
              <History className="size-8" />
            </EmptyMedia>
            <EmptyTitle>Записей пока нет</EmptyTitle>
            <EmptyDescription>Здесь появятся действия администратора и преподавателей</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="shadow-xs">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="px-4 py-2 font-medium">Время</th>
                    <th className="px-4 py-2 font-medium">Кто</th>
                    <th className="px-4 py-2 font-medium">Действие</th>
                    <th className="px-4 py-2 font-medium">Откуда вошёл</th>
                    <th className="px-4 py-2 font-medium">Подробности</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id} className="border-b last:border-0">
                      <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">
                        {formatTime(row.createdAt)}
                      </td>
                      <td className="px-4 py-2">
                        <div className="font-medium">{row.actorName ?? row.actorEmail}</div>
                        {row.actorName && (
                          <div className="text-xs text-muted-foreground">{row.actorEmail}</div>
                        )}
                      </td>
                      <td className="px-4 py-2">
                        <Badge variant={ACTION_BADGE[row.action] ?? "secondary"}>
                          {labels[row.action] ?? row.action}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        {row.ip ? (
                          <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1.5">
                              <LogIn className="size-3.5" /> {row.ip}
                            </span>
                            {row.via && <span>{LOGIN_VIA_LABEL[row.via] ?? row.via}</span>}
                            {shortAgent(row.userAgent) && (
                              <span className="flex items-center gap-1.5" title={row.userAgent ?? ""}>
                                <Monitor className="size-3.5" /> {shortAgent(row.userAgent)}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2">
                        {row.summary}
                        {row.entity && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            {row.entity}
                            {row.entityId !== null ? ` #${row.entityId}` : ""}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <Pager page={page} pages={pages} query={action ? { action } : {}} basePath="/admin/audit" />

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5" />
        Записи не редактируются и не удаляются из интерфейса — только чтение.
      </p>
    </div>
  );
}