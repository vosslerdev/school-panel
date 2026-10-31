"use client";

import { type ComponentType, useState } from "react";
import { initialsOf } from "@/components/shared/avatar";
import { useWorld } from "@/components/shared/world-provider";
import { everyWorld, type InstalledWorld } from "@/lib/world";
import type { ContributorPeriod, Contributor } from "./types";
import * as worlds from "./worlds";

export type { ContributorPeriod, Contributor } from "./types";

export interface TopContributorsProps {
  contributors: Contributor[];
  variant?: InstalledWorld<typeof worlds>;
  /** Project label shown in the header, e.g. "ada-dev/lumen". */
  repo?: string;
  /** Max people shown. */
  limit?: number;
  period?: ContributorPeriod;
  defaultPeriod?: ContributorPeriod;
  onPeriodChange?: (period: ContributorPeriod) => void;
  /** Which windows the switcher offers, in order. An empty list hides the switcher. */
  periods?: ContributorPeriod[];
  className?: string;
}

export type RankedContributor = {
  login: string;
  name: string;
  first: string;
  initials: string;
  avatarUrl?: string;
  /** 1-based rank. */
  rank: number;
  commits: number;
  /** Commits relative to the top contributor, 0–1 (bar length, podium height). */
  ratio: number;
};

/** Everything a world needs to draw the board. Worlds only render; state lives here. */
export type TopContributorsWorldProps = {
  people: RankedContributor[];
  /** Commits by everyone in the window, not only the people shown. */
  total: number;
  repo?: string;
  period: ContributorPeriod;
  periods: ContributorPeriod[];
  /** Spread on the button that picks period p. */
  periodButton: (p: ContributorPeriod) => {
    "aria-pressed": boolean;
    "aria-label": string;
    onClick: () => void;
  };
  className?: string;
};

export const PERIOD_LABEL: Record<ContributorPeriod, string> = {
  "30d": "30 дней",
  "90d": "90 дней",
  all: "год",
};

export const PERIOD_SHORT: Record<ContributorPeriod, string> = {
  "30d": "30д",
  "90d": "90д",
  all: "Год",
};

const PERIODS: ContributorPeriod[] = ["30d", "90d", "all"];

/** Ranks contributors by commits in a window: highest first, ties by login so the order is stable. */
function rankContributors(
  contributors: Contributor[],
  period: ContributorPeriod,
  limit: number,
): { people: RankedContributor[]; total: number } {
  const counted = contributors
    .map((c) => ({ c, commits: Math.max(0, c.byPeriod?.[period] ?? c.commits) }))
    .filter((x) => x.commits > 0)
    .sort((a, b) => b.commits - a.commits || a.c.login.localeCompare(b.c.login));
  const total = counted.reduce((sum, x) => sum + x.commits, 0);
  const top = counted[0]?.commits ?? 1;

  const people = counted.slice(0, Math.max(0, limit)).map(({ c, commits }, i) => {
    const name = c.name?.trim() || c.login;
    return {
      login: c.login,
      name,
      first: name.split(/\s+/)[0],
      initials: initialsOf(name),
      avatarUrl: c.avatarUrl,
      rank: i + 1,
      commits,
      ratio: commits / top,
    };
  });
  return { people, total };
}

/** The installed worlds; a single-world install draws its one world for any provider world. */
const VIEWS = everyWorld<ComponentType<TopContributorsWorldProps>>(worlds);

export function TopContributors({
  contributors,
  variant,
  repo,
  limit = 6,
  period: periodProp,
  defaultPeriod = "90d",
  onPeriodChange,
  periods: periodsProp = PERIODS,
  className,
}: TopContributorsProps) {
  const world = useWorld(variant);
  const [inner, setInner] = useState(defaultPeriod);
  // A window nobody has a count for would show all-time commits under "30 days" (GitHub's stats
  // aren't always ready), so only the windows the data covers are offered. All time always is.
  const periods = periodsProp.filter(
    (p) => p === "all" || contributors.some((c) => c.byPeriod?.[p] !== undefined),
  );
  const asked = periodProp ?? inner;
  const period = periods.includes(asked) ? asked : (periods[periods.length - 1] ?? "all");

  const setPeriod = (next: ContributorPeriod) => {
    if (next === period) return;
    if (periodProp === undefined) setInner(next);
    onPeriodChange?.(next);
  };

  const { people, total } = rankContributors(contributors, period, limit);
  const props: TopContributorsWorldProps = {
    people,
    total,
    repo,
    period,
    periods,
    periodButton: (p) => ({
      "aria-pressed": p === period,
      "aria-label": PERIOD_LABEL[p],
      onClick: () => setPeriod(p),
    }),
    className,
  };

  const View = VIEWS[world] ?? VIEWS.minimal;
  return <View {...props} />;
}
