// Общие для сервера и клиента определения журнала действий.
// Серверная часть — в lib/audit.ts ("server-only"), клиентские компоненты
// берут типы и подписи отсюда.

import type { Role } from "@/lib/jwt";

export type AuditAction =
  | "create"
  | "update"
  | "delete"
  | "password_reset"
  | "password_change"
  | "key_issue"
  | "key_revoke"
  | "code_issue"
  | "code_revoke"
  | "device_invite"
  | "device_revoke"
  | "import"
  | "class_create"
  | "class_update"
  | "class_delete"
  | "report_export"
  | "profile_update"
  | "login"
  | "logout"
  | "escalate";

export const AUDIT_ACTION_LABEL: Record<AuditAction, string> = {
  create: "Создание",
  update: "Изменение",
  delete: "Удаление",
  password_reset: "Сброс пароля",
  password_change: "Смена пароля",
  key_issue: "Выдача ключа",
  key_revoke: "Отзыв ключа",
  code_issue: "Выдача кода входа",
  code_revoke: "Отзыв кода входа",
  device_invite: "Приглашение устройства",
  device_revoke: "Отзыв устройства",
  import: "Импорт данных",
  class_create: "Создание пары",
  class_update: "Изменение пары",
  class_delete: "Удаление пары",
  report_export: "Выгрузка отчёта",
  profile_update: "Изменение профиля",
  login: "Вход",
  logout: "Выход",
  escalate: "Передача обращения",
};

/** Способ входа — «через что он вошёл». */
export const LOGIN_VIA_LABEL: Record<string, string> = {
  password: "пароль",
  access_key: "ключ входа",
  code: "код первого входа",
  sso: "SSO (Zitadel)",
};

export interface AuditActor {
  id: number;
  email: string;
}

export interface AuditEntry {
  action: AuditAction;
  entity?: string | null;
  entityId?: number | null;
  summary: string;
  meta?: Record<string, unknown> | null;
  /** входы: откуда, каким браузером и способом */
  ip?: string | null;
  userAgent?: string | null;
  via?: string | null;
}

export interface AuditPage {
  items: {
    id: number;
    action: AuditAction;
    entity: string | null;
    entityId: number | null;
    summary: string;
    actorEmail: string;
    actorName: string | null;
    ip: string | null;
    userAgent: string | null;
    via: string | null;
    createdAt: string;
  }[];
  total: number;
  page: number;
  pages: number;
}

export type CallerRole = Role;