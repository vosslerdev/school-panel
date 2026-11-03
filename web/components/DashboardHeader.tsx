import type { ReactNode } from "react";

import { CurrentDateTime } from "@/components/CurrentDateTime";
import { DashboardGreeting } from "@/components/DashboardGreeting";

/**
 * Шапка дашборда (Premium Utilitarian Minimalism): моноширинная служебная
 * строка, приветствие по времени суток, серифный заголовок и одна
 * волосяная линейка снизу. Версия — пастельная пилюля; справа — текущие
 * дата/время и действия страницы. Стили — в globals.css, блок
 * «Premium Utilitarian Minimalism».
 */
export function DashboardHeader({
  title,
  subtitle,
  rev,
  children,
}: {
  title: string;
  subtitle: string;
  rev?: string;
  children?: ReactNode;
}) {
  return (
    <header className="dash-header">
      <div className="dash-header__meta">
        <span>Система учёта посещаемости · VSU.BY</span>
        <span className="no-print">
          <CurrentDateTime />
        </span>
      </div>
      <div className="dash-header__row">
        <div>
          <DashboardGreeting />
          <h1 className="dash-header__title">{title}</h1>
          <p className="dash-header__sub">{subtitle}</p>
        </div>
        <div className="dash-header__side">
          {rev && (
            <data className="dash-header__rev" value={rev}>
              v {rev}
            </data>
          )}
          {children}
        </div>
      </div>
    </header>
  );
}
