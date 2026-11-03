import { Download, KeyRound, Lock, LogIn, LogOut, Pencil, Plus, Smartphone, Ticket, Trash2, Upload } from "lucide-react";

import { Timeline, type TimelineEvent } from "@/components/ovio/timeline/timeline";
import { LOGIN_VIA_LABEL, type AuditAction } from "@/lib/audit-shared";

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

/** Иконка-маркер по типу действия; размер совпадает с кругом маркера. */
const ICONS: Partial<Record<AuditAction, React.ReactNode>> = {
  create: <Plus size={13} aria-hidden />,
  class_create: <Plus size={13} aria-hidden />,
  update: <Pencil size={13} aria-hidden />,
  class_update: <Pencil size={13} aria-hidden />,
  profile_update: <Pencil size={13} aria-hidden />,
  delete: <Trash2 size={13} aria-hidden />,
  class_delete: <Trash2 size={13} aria-hidden />,
  import: <Upload size={13} aria-hidden />,
  report_export: <Download size={13} aria-hidden />,
  password_reset: <Lock size={13} aria-hidden />,
  password_change: <Lock size={13} aria-hidden />,
  key_issue: <KeyRound size={13} aria-hidden />,
  key_revoke: <KeyRound size={13} aria-hidden />,
  code_issue: <Ticket size={13} aria-hidden />,
  code_revoke: <Ticket size={13} aria-hidden />,
  device_invite: <Smartphone size={13} aria-hidden />,
  device_revoke: <Smartphone size={13} aria-hidden />,
  login: <LogIn size={13} aria-hidden />,
  logout: <LogOut size={13} aria-hidden />,
};

const TONES: Partial<Record<AuditAction, "neutral" | "success" | "danger">> = {
  login: "success",
  delete: "danger",
  class_delete: "danger",
  key_revoke: "danger",
  device_revoke: "danger",
  code_revoke: "danger",
};

/** Журнал действий → события ленты: кто, что сделал, откуда вошёл. */
export function toActivityEvents(items: DashboardActivityItem[]): TimelineEvent[] {
  return items.map((item) => {
    const isLogin = item.action === "login" || item.action === "logout";
    const meta = [
      item.actorName ?? item.actorEmail,
      isLogin && item.ip ? `с ${item.ip}` : null,
      isLogin && item.via && LOGIN_VIA_LABEL[item.via] ? `через ${LOGIN_VIA_LABEL[item.via]}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      id: String(item.id),
      at: item.createdAt,
      title: item.summary,
      meta: meta || undefined,
      icon: ICONS[item.action],
      tone: TONES[item.action],
      detail: isLogin && item.userAgent ? item.userAgent : undefined,
    };
  });
}

/**
 * Лента активности пользователей на дашборде: последние события журнала
 * действий, сгруппированные по дням. Высота фиксирована, лента прокручивается.
 */
export function ActivityFeed({ events }: { events: TimelineEvent[] }) {
  return (
    <section className="activity-card" aria-label="Активность пользователей">
      <div className="activity-card__head">
        <h2 className="activity-card__title">Активность</h2>
        <span className="activity-card__count">{events.length} событий</span>
      </div>
      {events.length === 0 ? (
        <p className="activity-card__empty">Пока тихо — действия пользователей появятся здесь.</p>
      ) : (
        <Timeline
          events={events}
          now={Date.now()}
          label="Активность пользователей"
          timeZone="Europe/Minsk"
          maxHeight={430}
        />
      )}
    </section>
  );
}
