"use client";

import { type ComponentType, useState } from "react";
import { useWorld } from "@/components/shared/world-provider";
import { everyWorld, type InstalledWorld } from "@/lib/world";
import { formatDate } from "@/lib/format";
import type { ChangeType, Release } from "./types";
import * as worlds from "./worlds";

export type { ChangeType, ChangelogItem, Release } from "./types";

export type ChangelogProps = {
  /** Newest first. */
  releases: Release[];
  variant?: InstalledWorld<typeof worlds>;
  /** How many releases to show, from the newest. Shows all when left out. */
  limit?: number;
  className?: string;
};

/** A release shaped for drawing: date formatted, items tagged, hash and commit kind filled in. */
export type ChangelogEntry = {
  /** As shown: "v4.1.14" for a version number, the tag as given otherwise ("nightly", "@scope/pkg@1.0.0"). */
  version: string;
  date: string;
  /** Machine-readable date for <time>, when the date was given as ISO. */
  dateTime?: string;
  /** Empty when the release has no title of its own (GitHub falls back to the tag). */
  title: string;
  items: { type?: ChangeType; text: string }[];
  hash: string;
  /** Conventional-commit kind for the Retro log: patch releases and fix-only releases are "fix". */
  kind: "feat" | "fix";
};

/** Everything a world needs to draw the changelog. Worlds only render; state lives here. */
export type ChangelogWorldProps = {
  releases: ChangelogEntry[];
  /** Craft: the card on top of the stack. */
  top: number;
  next: () => void;
  /** Toy: the open release, or -1 when all are closed. */
  open: number;
  toggle: (index: number) => void;
  className?: string;
};

export const TYPE_LABEL: Record<ChangeType, string> = {
  added: "Добавлено",
  fixed: "Исправлено",
  changed: "Изменено",
};

/** A stable 7-character hex hash (FNV-1a), so the same version always prints the same commit. */
function shortHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0).toString(16) + "0000000").slice(0, 7);
}

function toEntry(release: Release): ChangelogEntry {
  const iso = /^\d{4}-\d{2}-\d{2}/.test(release.date) ? release.date : undefined;
  const items = release.items.map((item) => (typeof item === "string" ? { text: item } : item));
  // The patch number of a semver ("1.0.1-beta.1" is a patch), 0 for anything else.
  const patch = Number(/^v?\d+\.\d+\.(\d+)/.exec(release.version)?.[1] ?? 0) > 0;
  const bare = release.version.replace(/^v(?=\d)/, "");
  const version = /^\d/.test(bare) ? `v${bare}` : bare;
  const same = (t: string) => t.trim().replace(/^v(?=\d)/, "") === bare;
  const fixOnly = items.length > 0 && items.every((item) => item.type === "fixed");
  return {
    version,
    date: iso ? formatDate(iso) : release.date,
    dateTime: iso,
    title: same(release.title) ? "" : release.title,
    items,
    hash: release.hash?.slice(0, 7) ?? shortHash(release.version),
    kind: patch || fixOnly ? "fix" : "feat",
  };
}

/** The installed worlds; a single-world install draws its one world for any provider world. */
const VIEWS = everyWorld<ComponentType<ChangelogWorldProps>>(worlds);

export function Changelog({ releases, variant, limit, className }: ChangelogProps) {
  const world = useWorld(variant);
  const [top, setTop] = useState(0);
  const [open, setOpen] = useState(0);
  const entries = releases.slice(0, limit).map(toEntry);

  const props: ChangelogWorldProps = {
    releases: entries,
    top: entries.length ? top % entries.length : 0,
    next: () => setTop((t) => (t + 1) % Math.max(1, entries.length)),
    open,
    toggle: (i) => setOpen((o) => (o === i ? -1 : i)),
    className,
  };

  const View = VIEWS[world] ?? VIEWS.minimal;
  return <View {...props} />;
}
