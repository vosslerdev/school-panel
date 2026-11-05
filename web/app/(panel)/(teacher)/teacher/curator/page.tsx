import { CuratorTab } from "@/components/TeacherWorkspace";
import { CurrentDateTime } from "@/components/CurrentDateTime";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  return (
    <div className="dash">
      <header className="dash-header">
        <div className="dash-header__meta">
          <span>Кураторство · VSU.BY</span>
          <span className="no-print">
            <CurrentDateTime />
          </span>
        </div>
        <div className="dash-header__row">
          <div>
            <h1 className="dash-header__title">Кураторство</h1>
            <p className="dash-header__sub">
              Состав групп, где преподаватель куратор. Куратора назначает администратор.
            </p>
          </div>
          <div className="dash-header__side">
            <span className="dash-header__rev">Состав группы</span>
          </div>
        </div>
      </header>
      <CuratorTab teacherId={session.id} canPick={session.role === "ADMIN"} />
    </div>
  );
}
