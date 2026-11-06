import { ArchiveTab } from "@/components/ArchiveTab";
import { CurrentDateTime } from "@/components/CurrentDateTime";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requireRole(["TEACHER", "ADMIN"]);
  return (
    <div className="dash">
      <header className="dash-header">
        <div className="dash-header__meta">
          <span>Контингент · VSU.BY</span>
          <span className="no-print">
            <CurrentDateTime />
          </span>
        </div>
        <div className="dash-header__row">
          <div>
            <h1 className="dash-header__title">Архив</h1>
            <p className="dash-header__sub">
              Выпущенные группы и их студенты: закрытые дела с полной историей
              пропусков. Отчёт только для просмотра.
            </p>
          </div>
          <div className="dash-header__side">
            <span className="dash-header__rev">Только чтение</span>
          </div>
        </div>
      </header>
      <ArchiveTab />
    </div>
  );
}
