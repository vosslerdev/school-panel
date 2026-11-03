import type { ReactNode } from "react";

import { CurrentDateTime } from "@/components/CurrentDateTime";

/**
 * Шапка печатного листа (Swiss Industrial Print): моноширинная служебная
 * строка, макрозаголовок с отрицательным трекингом и двойная линейка —
 * 3px красная поверх 1px угольной. Правая часть — текущие дата/время,
 * красный штамп REV и произвольные действия страницы.
 */
export function SwissDashboardHeader({
  title,
  subtitle,
  unit,
  rev,
  children,
}: {
  title: string;
  subtitle: string;
  unit: string;
  rev?: string;
  children?: ReactNode;
}) {
  return (
    <header className="swiss-header">
      <div className="swiss-header__meta">
        <span>
          NM ® система учёта посещаемости <span aria-hidden>{" /// "}</span> {unit}
        </span>
        <span className="no-print">
          <CurrentDateTime />
        </span>
      </div>
      <div className="swiss-header__row">
        <div>
          <h1 className="swiss-header__title">{title}</h1>
          <p className="swiss-header__sub">{subtitle}</p>
        </div>
        <div className="swiss-header__side">
          {rev && (
            <data className="swiss-header__rev" value={rev}>
              REV {rev}
            </data>
          )}
          {children}
        </div>
      </div>
    </header>
  );
}
