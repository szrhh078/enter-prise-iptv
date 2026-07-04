import { createHash } from "crypto";
import type { ParsedM3UEntry } from "./parser";

/** Stable hash used as the de-dup key for a stream URL (ignores query-string tokens that rotate). */
export function hashStreamUrl(url: string): string {
  const stripped = url.replace(/[?#].*$/, "");
  return createHash("sha1").update(stripped).digest("hex");
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/**
 * Deduplicates parsed entries against each other within a single import batch.
 * Cross-batch dedup (against existing Firestore channels) happens in importer.ts
 * via the streamUrlHash index.
 */
export function dedupeEntries(entries: ParsedM3UEntry[]): {
  unique: ParsedM3UEntry[];
  duplicates: number;
} {
  const seen = new Set<string>();
  const unique: ParsedM3UEntry[] = [];
  let duplicates = 0;

  for (const entry of entries) {
    const key = hashStreamUrl(entry.url);
    if (seen.has(key)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);
    unique.push(entry);
  }

  return { unique, duplicates };
}
