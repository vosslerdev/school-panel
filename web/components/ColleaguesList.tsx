"use client";

import { useState } from "react";

import { Pager } from "@/components/Pager";
import { initialsOf, plural } from "@/components/people-primitives";
import { CurrentDateTime } from "@/components/CurrentDateTime";
import { UserProfileDialog } from "@/components/UserProfileDialog";
import type { Colleague, ProfileCard } from "@/lib/teacher";

/** Клик по самой карточке человека открывает подробную визитку - то же окно,
 *  что у администратора на «Все пользователях». Вложенные кнопки и ссылки
 *  (телефон, «читать целиком») остаются отдельными действиями. */
function personClickProps(open: () => void) {
  return {
    role: "button" as const,
    tabIndex: 0,
    "aria-haspopup": "dialog" as const,
    onClick: open,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    },
  };
}

/** Клик по вложенному действию не должен открывать визитку. */
function stop(e: React.SyntheticEvent) {
  e.stopPropagation();
}

/** Аватар человека: квадрат с волосяной рамкой, как в профиле;
 *  без фото - инициалы на тихой подложке. */
function ColleagueAvatar({ person, small = false }: { person: Colleague; small?: boolean }) {
  return (
    <span className={`coll-avatar${small ? " coll-avatar--sm" : ""}`} aria-hidden>
      {person.avatar ? (
        // аватар отдаёт /api/avatar - фиксированный квадрат с обрезкой
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.avatar} alt="" />
      ) : (
        initialsOf(person.name)
      )}
    </span>
  );
}

/** Роль администратора - пастельная метка вместо плотной плашки. */
function AdminPill({ kind }: { kind: "ADMIN" | "DEAN_ADMIN" }) {
  return <span className="coll-pill">{kind === "DEAN_ADMIN" ? "админ деканата" : "админ"}</span>;
}

function positionOf(person: Colleague): string {
  if (person.position) return person.position;
  if (person.kind === "DEAN_ADMIN") return "администратор деканата";
  if (person.kind === "ADMIN") return "администратор системы";
  return "преподаватель";
}

function PersonCard({
  person,
  expanded,
  onToggle,
  onOpenProfile,
  index,
}: {
  person: Colleague;
  expanded: boolean;
  onToggle: () => void;
  onOpenProfile: () => void;
  index: number;
}) {
  const title = [person.academicDegree, person.academicTitle].filter(Boolean).join(", ");

  return (
    <article
      style={{ animationDelay: `${Math.min(index, 11) * 45}ms` }}
      className="coll-card"
      title="Открыть подробный профиль"
      {...personClickProps(onOpenProfile)}
    >
      <div className="coll-card__top">
        <ColleagueAvatar person={person} />
        <div className="coll-card__head">
          <div className="coll-card__name-row">
            <h3 className="coll-card__name">{person.name}</h3>
            {person.kind !== "TEACHER" && <AdminPill kind={person.kind} />}
          </div>
          <p className="coll-card__pos">{positionOf(person)}</p>
          {title && <p className="coll-card__deg">{title}</p>}
        </div>
      </div>

      {(person.phone || person.office) && (
        <div className="coll-chips">
          {person.phone && (
            <span onClick={stop} onKeyDown={stop}>
              <a className="coll-chip" href={`tel:${person.phone.replace(/[^\d+]/g, "")}`}>
                {person.phone}
              </a>
            </span>
          )}
          {person.office && <span className="coll-chip">каб. {person.office}</span>}
        </div>
      )}

      {person.bio && (
        <div>
          <p
            className={`m-0 text-sm leading-relaxed whitespace-pre-wrap text-pretty ${
              expanded ? "" : "line-clamp-3"
            }`}
          >
            {person.bio}
          </p>
          {(expanded || person.bio.length > 160) && (
            <button
              type="button"
              className="coll-more mt-2"
              onClick={(e) => {
                stop(e);
                onToggle();
              }}
            >
              {expanded ? "свернуть" : "читать целиком"}
            </button>
          )}
        </div>
      )}

      {person.giftPrefs && (
        <div className="coll-gifts">
          <span className="coll-gifts__label">в подарок</span>
          <span>{person.giftPrefs}</span>
        </div>
      )}
    </article>
  );
}

function PersonRow({
  person,
  expanded,
  onToggle,
  onOpenProfile,
  index,
}: {
  person: Colleague;
  expanded: boolean;
  onToggle: () => void;
  onOpenProfile: () => void;
  index: number;
}) {
  const title = [person.academicDegree, person.academicTitle].filter(Boolean).join(", ");
  return (
    <div
      style={{ animationDelay: `${Math.min(index, 11) * 30}ms` }}
      className="coll-row"
      title="Открыть подробный профиль"
      {...personClickProps(onOpenProfile)}
    >
      <ColleagueAvatar person={person} small />
      <div className="coll-row__head">
        <div className="coll-row__name-row">
          <span className="coll-row__name">{person.name}</span>
          {person.kind !== "TEACHER" && <AdminPill kind={person.kind} />}
        </div>
        <div className="coll-row__pos">
          {positionOf(person)}
          {title ? ` · ${title}` : ""}
        </div>
      </div>

      <div className="coll-chips">
        {person.phone && (
          <span onClick={stop} onKeyDown={stop}>
            <a className="coll-chip" href={`tel:${person.phone.replace(/[^\d+]/g, "")}`}>
              {person.phone}
            </a>
          </span>
        )}
        {person.office && <span className="coll-chip">каб. {person.office}</span>}
      </div>

      {person.bio && (
        <button
          type="button"
          className="coll-more"
          onClick={(e) => {
            stop(e);
            onToggle();
          }}
        >
          {expanded ? "свернуть" : "подробнее"}
        </button>
      )}

      {expanded && person.bio && <p className="coll-row__bio">{person.bio}</p>}
    </div>
  );
}

/** Список коллег: поиск и постраничность - на сервере, вид (плитка/список)
 *  и раскрытие карточек - на клиенте. */
export function ColleaguesList({
  items,
  total,
  page,
  pages,
  q,
}: {
  items: Colleague[];
  total: number;
  page: number;
  pages: number;
  q: string;
}) {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [expanded, setExpanded] = useState<number[]>([]);
  const [profile, setProfile] = useState<ProfileCard | null>(null);

  const toggle = (id: number) =>
    setExpanded((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  // Визитка открывается сразу по данным списка, а кафедра и руководитель
  // подставляются запросом: в permissions роли TEACHER этих связей нет.
  const openProfile = (person: Colleague) => {
    setProfile({ ...person, email: null, place: null, superior: null });
    void fetch(`/api/colleagues/${person.id}`)
      .then((r) => r.json())
      .then((r: { data?: { card?: ProfileCard } }) => {
        if (r.data?.card) setProfile(r.data.card);
      })
      .catch(() => undefined);
  };

  return (
    <div className="dash coll-page">
      <header className="dash-header">
        <div className="dash-header__meta">
          <span>Справочник сотрудников · VSU.BY</span>
          <span className="no-print">
            <CurrentDateTime />
          </span>
        </div>
        <div className="dash-header__row">
          <div>
            <h1 className="dash-header__title">Коллеги</h1>
            <p className="dash-header__sub">
              {total
                ? `${total} ${plural(total, "человек", "человека", "человек")} - визитки, контакты и пожелания к подаркам.`
                : "Других сотрудников пока нет."}
            </p>
          </div>
        </div>
      </header>

      <div className="coll-toolbar">
        <form method="get" action="/teacher/colleagues" className="coll-search">
          <label className="sr-only" htmlFor="colleague-search">Поиск коллег</label>
          <input
            id="colleague-search"
            name="q"
            defaultValue={q}
            placeholder="ФИО, должность или кабинет"
            className="coll-search__input"
          />
          <button type="submit" className="abs-button abs-button--primary">Найти</button>
          {q && <a href="/teacher/colleagues" className="abs-button">Сбросить</a>}
        </form>

        <div className="coll-toggle" role="group" aria-label="Вид списка">
          <button type="button" aria-pressed={view === "grid"} onClick={() => setView("grid")}>
            Плитка
          </button>
          <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>
            Список
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <section className="pf-card coll-empty">
          <h2 className="text-base font-semibold">{q ? "Никого не нашлось" : "Пока вы один"}</h2>
          <p className="pf-note mt-1">
            {q
              ? "Попробуйте часть фамилии, должность или номер кабинета"
              : "Как только появятся другие сотрудники, они будут здесь"}
          </p>
          {q && <a href="/teacher/colleagues" className="abs-button mt-4">Сбросить поиск</a>}
        </section>
      ) : view === "grid" ? (
        <div className="coll-grid">
          {items.map((person, i) => (
            <PersonCard
              key={person.id}
              person={person}
              index={i}
              expanded={expanded.includes(person.id)}
              onToggle={() => toggle(person.id)}
              onOpenProfile={() => openProfile(person)}
            />
          ))}
        </div>
      ) : (
        <div className="coll-rows">
          {items.map((person, i) => (
            <PersonRow
              key={person.id}
              person={person}
              index={i}
              expanded={expanded.includes(person.id)}
              onToggle={() => toggle(person.id)}
              onOpenProfile={() => openProfile(person)}
            />
          ))}
        </div>
      )}

      <UserProfileDialog user={profile} onClose={() => setProfile(null)} />

      <Pager page={page} pages={pages} query={{ q }} basePath="/teacher/colleagues" />

      {total > 0 && (
        <p className="pf-note">
          Клик по карточке открывает подробную визитку. Данные профиля видны всем сотрудникам -
          учитывайте это, заполняя «о себе» и подарки.
        </p>
      )}
    </div>
  );
}
