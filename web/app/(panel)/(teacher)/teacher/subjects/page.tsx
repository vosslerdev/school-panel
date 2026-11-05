import { SubjectsManager } from "@/components/SubjectsManager";
import { CurrentDateTime } from "@/components/CurrentDateTime";
import { requireRole } from "@/lib/require-session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  // Администратору сначала выбирается преподаватель, затем ведутся его
  // предметы; преподаватель ведёт только свои.
  return (
    <div className="dash">
      <header className="dash-header">
        <div className="dash-header__meta">
          <span>Предметы и группы · VSU.BY</span>
          <span className="no-print">
            <CurrentDateTime />
          </span>
        </div>
        <div className="dash-header__row">
          <div>
            <h1 className="dash-header__title">Предметы</h1>
            <p className="dash-header__sub">
              Названия предметов и группы, которые их изучают. Переименование и
              привязка — прямо на карте.
            </p>
          </div>
          <div className="dash-header__side">
            <span className="dash-header__rev">Предметы · группы</span>
          </div>
        </div>
      </header>
      <SubjectsManager
        teacherId={session.role === "ADMIN" ? 0 : session.id}
        canPick={session.role === "ADMIN"}
      />
    </div>
  );
}
