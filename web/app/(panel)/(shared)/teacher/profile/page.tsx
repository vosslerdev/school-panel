import { requireRole } from "@/lib/require-session";
import { getMyProfile } from "@/lib/profile";
import { CurrentDateTime } from "@/components/CurrentDateTime";
import { LoginSecurityCard } from "@/components/LoginSecurityCard";
import { MyProfileEditor } from "@/components/MyProfileEditor";

export const dynamic = "force-dynamic";

const ROLE_LABEL: Record<string, string> = {
  TEACHER: "Преподаватель",
  ADMIN: "Администратор",
  DEAN_ADMIN: "Администратор деканата",
};

// Личный профиль: слева визитка (как вас видят коллеги, студенты и отчёты),
// справа вход и безопасность (почта-логин и пароль). Общий модуль для
// преподавателя, глобального администратора и администратора деканата.
// Пароль задаётся здесь же: преподаватель, вошедший по ключу, придумывает его
// сам (поле «Текущий пароль» — пустым); пароль можно и не задавать.
export default async function Page() {
  const session = await requireRole(["TEACHER", "ADMIN", "DEAN_ADMIN"]);
  const profile = await getMyProfile(session.id);
  return (
    <div className="dash">
      <header className="dash-header">
        <div className="dash-header__meta">
          <span>Личный профиль · VSU.BY</span>
          <span className="no-print">
            <CurrentDateTime />
          </span>
        </div>
        <div className="dash-header__row">
          <div>
            <h1 className="dash-header__title">Профиль</h1>
            <p className="dash-header__sub">
              Визитка — то, что о вас видят другие; почта и пароль — вход в систему.
            </p>
          </div>
          <div className="dash-header__side">
            <span className="dash-header__rev">{ROLE_LABEL[session.role] ?? session.role}</span>
          </div>
        </div>
      </header>
      <div className="pf-grid">
        <MyProfileEditor profile={profile} isTeacher={session.role === "TEACHER"} />
        <LoginSecurityCard email={profile.email} />
      </div>
    </div>
  );
}
