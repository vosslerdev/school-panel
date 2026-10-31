import "server-only";

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ChangeType, Release } from "@/components/ovio/changelog/changelog";

const CHANGE_TYPES: Record<string, ChangeType> = {
  Добавлено: "added",
  Исправлено: "fixed",
  Изменено: "changed",
};

function plainText(markdown: string): string {
  return markdown
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

export function parseReleases(markdown: string): Release[] {
  const releases: Release[] = [];
  let changeType: ChangeType | undefined;

  for (const line of markdown.split("\n")) {
    const heading = /^##\s+(.+?)\s*$/.exec(line);
    if (heading) {
      const version = heading[1];
      releases.push({ version, date: "", title: version, items: [] });
      changeType = undefined;
      continue;
    }

    const section = /^###\s+(.+?)\s*$/.exec(line);
    if (section) {
      changeType = CHANGE_TYPES[section[1]];
      continue;
    }

    const item = /^\s*-\s+(.+?)\s*$/.exec(line);
    const release = releases.at(-1);
    if (item && release) {
      release.items.push({ type: changeType, text: plainText(item[1]) });
    }
  }

  return releases;
}

export function getReleases(): Release[] {
  return parseReleases(readFileSync(join(process.cwd(), "..", "CHANGELOG.md"), "utf8"));
}
