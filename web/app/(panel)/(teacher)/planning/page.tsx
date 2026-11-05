import { PlanningPanel } from "@/components/PlanningPanel";
import { CurrentDateTime } from "@/components/CurrentDateTime";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  // Администратор планирует за любого преподавателя — как в кабинете.
  return (
    <div className="dash">
      <header className="dash-header">
        <div className="dash-header__meta">
          <span>Планирование · VSU.BY</span>
          <span className="no-print">
            <CurrentDateTime />
          </span>
        </div>
        <div className="dash-header__row">
          <div>
            <h1 className="dash-header__title">Планирование</h1>
            <p className="dash-header__sub">
              Выберите предмет и группу, укажите день и аудиторию — пара сразу появится
              в календаре. Отметки посещаемости ставятся там же.
            </p>
          </div>
          <div className="dash-header__side">
            <span className="dash-header__rev">Пара → календарь</span>
          </div>
        </div>
      </header>
      <PlanningPanel teacherId={session.id} canSwitchTeacher={session.role === "ADMIN"} />
    </div>
  );
}
