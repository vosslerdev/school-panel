"use client";

import {
  type ComponentType,
  useCallback,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useWorld } from "@/components/shared/world-provider";
import { everyWorld, type InstalledWorld } from "@/lib/world";
import { formatNumber } from "@/lib/format";
import { keyToIndex } from "@/lib/keys";
import type { BundleVersion } from "./types";
import * as worlds from "./worlds";

export type { BundleVersion } from "./types";

export type BundleSizeProps = {
  packageName: string;
  /** Newest first. */
  versions: BundleVersion[];
  /** Size budget in kB. Leave out and the bar scales to the largest version. */
  budget?: number;
  variant?: InstalledWorld<typeof worlds>;
  className?: string;
};

/** "down" is smaller than the previous version, "first" has no previous version. */
export type BundleTrend = "down" | "up" | "same" | "first";

/** The selected version, in kB, measured against the previous one and the budget. */
export type BundleReading = {
  version: string;
  raw: number;
  gzip: number;
  brotli?: number;
  dependencies?: number;
  previous?: { version: string; raw: number };
  /** Absolute change from the previous version, in percent. */
  delta: number;
  trend: BundleTrend;
  /** Bar scale in kB: the budget, or the largest version rounded up. */
  scale: number;
  budget?: number;
  /** Raw size as a share of the scale, 0 to 1. */
  fill: number;
  /** Previous raw size as a share of the scale, 0 to 1. */
  previousFill?: number;
  /** Raw size as a whole percent of the scale (can pass 100). */
  percent: number;
  over: boolean;
};

/** Everything a world needs to draw the panel. Worlds only render; state lives here. */
export type BundleSizeWorldProps = {
  packageName: string;
  versions: string[];
  index: number;
  reading: BundleReading;
  /** Spread on the element around the version buttons. */
  tablist: {
    role: "tablist";
    "aria-label": string;
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  };
  /** Spread on version i's button. */
  tab: (i: number) => {
    ref: (el: HTMLButtonElement | null) => void;
    id: string;
    role: "tab";
    "aria-selected": boolean;
    "aria-controls": string;
    tabIndex: number;
    onClick: () => void;
  };
  /** Spread on the element showing the selected version. */
  panel: { id: string; role: "tabpanel"; "aria-labelledby": string };
  className?: string;
};

const kB = (value: number) => value;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** Rounds a decrease or increase to one decimal, the precision every world shows. */
const round1 = (n: number) => Math.round(n * 10) / 10;

function readBundle(versions: BundleVersion[], index: number, budget?: number) {
  const current = versions[index];
  const prev = versions[index + 1];
  const raw = kB(current.raw);
  const largest = Math.max(...versions.map((v) => kB(v.raw)));
  // A budget of 0 or less can't be a scale; fall back to the largest version.
  const limit = budget !== undefined && budget > 0 ? budget : undefined;
  const scale = limit ?? Math.max(10, Math.ceil(largest / 10) * 10);
  const before = prev ? kB(prev.raw) : 0;
  // From nothing, any size is up; a 0-byte previous version can't give a percentage.
  const delta = !prev
    ? 0
    : before > 0
      ? round1(((raw - before) / before) * 100)
      : raw > 0
        ? 100
        : 0;

  return {
    version: current.version,
    raw,
    gzip: kB(current.gzip),
    brotli: current.brotli === undefined ? undefined : kB(current.brotli),
    dependencies: current.dependencies,
    previous: prev && { version: prev.version, raw: kB(prev.raw) },
    delta: Math.abs(delta),
    trend: !prev ? "first" : delta < 0 ? "down" : delta > 0 ? "up" : "same",
    scale,
    budget: limit,
    fill: clamp01(raw / scale),
    previousFill: prev && clamp01(kB(prev.raw) / scale),
    percent: Math.round((raw / scale) * 100),
    over: limit !== undefined && raw > limit,
  } satisfies BundleReading;
}

/** "-8.4%", "+3.0%" or "±0%". */
export function signedDelta(r: BundleReading) {
  if (r.trend === "same") return "±0%";
  return `${r.trend === "down" ? "-" : "+"}${r.delta.toFixed(1)}%`;
}

/** "-8.4% VS 1.1.0": the change as a terminal or a label prints it. */
export function deltaLabel(r: BundleReading) {
  return r.previous ? `${signedDelta(r)} VS ${r.previous.version}` : "FIRST RELEASE";
}

export const ARROW: Record<BundleTrend, string> = { down: "↓", up: "↑", same: "=", first: "·" };

export const KB_FORMAT = { minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;

export function formatSize(value: number) {
  return formatNumber(value);
}

/** The installed worlds; a single-world install draws its one world for any provider world. */
const VIEWS = everyWorld<ComponentType<BundleSizeWorldProps>>(worlds);

export function BundleSize({ packageName, versions, budget, variant, className }: BundleSizeProps) {
  const world = useWorld(variant);
  const [selected, setSelected] = useState(0);
  const index = Math.max(0, Math.min(versions.length - 1, selected));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const select = useCallback(
    (next: number) => setSelected(Math.max(0, Math.min(versions.length - 1, next))),
    [versions.length],
  );

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const next = keyToIndex(event.key, index, versions.length, { wrap: true });
    if (next === null) return;
    event.preventDefault();
    select(next);
    refs.current[next]?.focus();
  };

  if (versions.length === 0) return null;

  const props: BundleSizeWorldProps = {
    packageName,
    versions: versions.map((v) => v.version),
    index,
    reading: readBundle(versions, index, budget),
    tablist: { role: "tablist", "aria-label": `${packageName}: выбор месяца`, onKeyDown },
    tab: (i) => ({
      ref: (el) => {
        refs.current[i] = el;
      },
      id: `${id}-tab-${i}`,
      role: "tab",
      "aria-selected": i === index,
      "aria-controls": `${id}-panel`,
      tabIndex: i === index ? 0 : -1,
      onClick: () => select(i),
    }),
    panel: { id: `${id}-panel`, role: "tabpanel", "aria-labelledby": `${id}-tab-${index}` },
    className,
  };

  const View = VIEWS[world] ?? VIEWS.minimal;
  return <View {...props} />;
}

export function barLabel(r: BundleReading) {
  return `${formatSize(r.raw)} занятий из ${formatSize(r.scale)} максимум за месяц, ${r.percent}%`;
}
