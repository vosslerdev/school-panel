"use client";

import { type ComponentType, useMemo } from "react";
import { useWorld } from "@/components/shared/world-provider";
import { everyWorld, type InstalledWorld } from "@/lib/world";
import { EMPTY_WEEK, readDownloads, type WeekPoint } from "./chart";
import type { DownloadWeek } from "./types";
import * as worlds from "./worlds";

export type { DownloadWeek } from "./types";
export { formatDelta } from "./chart";

export type NpmDownloadsProps = {
  packageName: string;
  data: DownloadWeek[];
  weeks?: number;
  goal?: number;
  variant?: InstalledWorld<typeof worlds>;
  className?: string;
};

export type NpmDownloadsWorldProps = {
  packageName: string;
  points: WeekPoint[];
  latest: WeekPoint;
  total: number;
  peak: number;
  goal?: number;
  goalProgress: number;
  goalHeight: number;
  summary: string;
  className?: string;
};

const VIEWS = everyWorld<ComponentType<NpmDownloadsWorldProps>>(worlds);

export function NpmDownloads({
  packageName,
  data,
  weeks = 12,
  goal: goalProp,
  variant,
  className,
}: NpmDownloadsProps) {
  const goal = goalProp !== undefined && Number.isFinite(goalProp) && goalProp > 0 ? goalProp : undefined;
  const world = useWorld(variant);
  const { points, latest, total, peak, goalHeight, summary } = useMemo(
    () => readDownloads(packageName, data, weeks, goal),
    [packageName, data, weeks, goal],
  );

  const props: NpmDownloadsWorldProps = {
    packageName,
    points,
    latest: points.length ? latest : EMPTY_WEEK,
    total,
    peak,
    goal,
    goalProgress: goal ? Math.min(1, latest.downloads / goal) : 0,
    goalHeight,
    summary,
    className,
  };

  const View = VIEWS[world] ?? VIEWS.minimal;
  return <View {...props} />;
}
