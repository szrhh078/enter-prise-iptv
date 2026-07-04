import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { parseM3U, detectStreamFormat, type ParsedM3UEntry } from "./parser";
import { dedupeEntries, hashStreamUrl, slugify } from "./deduplicate";
import { initialHealth } from "@/lib/player/health-scoring";
import type { Channel, ChannelSource } from "@/lib/types/channel";

export interface ImportOptions {
  playlistSourceId: string;
  playlistUrl: string;
  /** Category to assign new channels to if group-title doesn't map to an existing category */
  fallbackCategoryName?: string;
}

export interface ImportSummary {
  jobId: string;
  totalParsed: number;
  duplicatesInFile: number;
  created: number;
  updated: number;
  skippedAdminLocked: number;
  failed: number;
  warnings: string[];
  durationMs: number;
}

const FIRESTORE_BATCH_LIMIT = 450; // stay safely under the 500-write hard limit

/**
 * Imports one M3U playlist. Designed to be safe to run on a 100,000+ channel
 * catalog: streaming-parses the file, batches Firestore writes, and never
 * touches a channel where `isAdminOverride === true` (the "admin edits are
 * never overwritten" guarantee).
 */
export async function importPlaylist(opts: ImportOptions): Promise<ImportSummary> {
  const startedAt = Date.now();
  const jobRef = adminDb.collection("importJobs").doc();
  await jobRef.set({
    id: jobRef.id,
    playlistSourceId: opts.playlistSourceId,
    status: "running",
    startedAt,
  });

  const summary: ImportSummary = {
    jobId: jobRef.id,
    totalParsed: 0,
    duplicatesInFile: 0,
    created: 0,
    updated: 0,
    skippedAdminLocked: 0,
    failed: 0,
    warnings: [],
    durationMs: 0,
  };

  try {
    const res = await fetch(opts.playlistUrl, { cache: "no-store" });
    if (!res.ok) throw new Error(`Playlist fetch failed: HTTP ${res.status}`);
    const text = await res.text();

    const { entries, warnings } = parseM3U(text);
    const { unique, duplicates } = dedupeEntries(entries);
    summary.totalParsed = entries.length;
    summary.duplicatesInFile = duplicates;
    summary.warnings = warnings.slice(0, 50); // cap stored warnings

    const categoryCache = await preloadCategoryMap();

    for (let i = 0; i < unique.length; i += FIRESTORE_BATCH_LIMIT) {
      const slice = unique.slice(i, i + FIRESTORE_BATCH_LIMIT);
      const result = await processBatch(slice, opts, categoryCache);
      summary.created += result.created;
      summary.updated += result.updated;
      summary.skippedAdminLocked += result.skippedAdminLocked;
      summary.failed += result.failed;
    }

    await jobRef.update({
      status: "completed",
      finishedAt: Date.now(),
      summary,
    });
  } catch (err) {
    summary.failed += 1;
    await jobRef.update({
      status: "failed",
      finishedAt: Date.now(),
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  } finally {
    summary.durationMs = Date.now() - startedAt;
  }

  return summary;
}

async function preloadCategoryMap(): Promise<Map<string, string>> {
  const snap = await adminDb.collection("categories").get();
  const map = new Map<string, string>();
  snap.forEach((doc) => map.set((doc.data().name as string).toLowerCase(), doc.id));
  return map;
}

async function processBatch(
  entries: ParsedM3UEntry[],
  opts: ImportOptions,
  categoryCache: Map<string, string>
) {
  const batch = adminDb.batch();
  let created = 0,
    updated = 0,
    skippedAdminLocked = 0,
    failed = 0;

  // Look up existing channels for this batch by streamUrlHash in one query
  // rather than N individual reads.
  const hashes = entries.map((e) => hashStreamUrl(e.url));
  const existingByHash = await fetchExistingByHashes(hashes);

  for (const entry of entries) {
    try {
      const hash = hashStreamUrl(entry.url);
      const existing = existingByHash.get(hash);

      if (existing?.isAdminOverride) {
        skippedAdminLocked += 1;
        continue; // admin edits are NEVER overwritten by auto-update
      }

      const categoryId =
        (entry.groupTitle && categoryCache.get(entry.groupTitle.toLowerCase())) ||
        categoryCache.get((opts.fallbackCategoryName ?? "Uncategorized").toLowerCase()) ||
        "uncategorized";

      const now = Date.now();
      const source: ChannelSource = {
        id: hash.slice(0, 12),
        priority: 0,
        url: entry.url,
        format: detectStreamFormat(entry.url),
        addedBy: "import",
        isAdminOverride: false,
        health: initialHealth(),
        createdAt: existing?.sources[0]?.createdAt ?? now,
        updatedAt: now,
      };

      const docId = existing?.id ?? adminDb.collection("channels").doc().id;
      const ref = adminDb.collection("channels").doc(docId);

      const channelDoc: Partial<Channel> = {
        id: docId,
        name: entry.name,
        slug: slugify(entry.name),
        logoUrl: entry.logoUrl,
        categoryId,
        categoryName: entry.groupTitle ?? "Uncategorized",
        country: entry.tvgCountry ?? "UN",
        language: entry.tvgLanguage ?? "und",
        tags: [],
        // Preserve admin-added backup sources (priority 1-5); only the
        // primary (priority 0) slot is owned by the importer.
        sources: existing
          ? [source, ...existing.sources.filter((s) => s.priority !== 0)]
          : [source],
        status: existing?.status ?? "enabled",
        overallHealth: existing?.overallHealth ?? "unknown",
        sourcePlaylistId: opts.playlistSourceId,
        streamUrlHash: hash,
        isAdminOverride: false,
        isCustom: false,
        viewCount7d: existing?.viewCount7d ?? 0,
        favoriteCount: existing?.favoriteCount ?? 0,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      batch.set(ref, channelDoc, { merge: true });
      existing ? (updated += 1) : (created += 1);
    } catch {
      failed += 1;
    }
  }

  await batch.commit();
  return { created, updated, skippedAdminLocked, failed };
}

async function fetchExistingByHashes(hashes: string[]): Promise<Map<string, Channel>> {
  const map = new Map<string, Channel>();
  // Firestore `in` queries cap at 30 values — chunk accordingly.
  for (let i = 0; i < hashes.length; i += 30) {
    const chunk = hashes.slice(i, i + 30);
    const snap = await adminDb.collection("channels").where("streamUrlHash", "in", chunk).get();
    snap.forEach((doc) => map.set(doc.data().streamUrlHash as string, doc.data() as Channel));
  }
  return map;
}
