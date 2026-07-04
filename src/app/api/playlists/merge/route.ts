import { NextResponse, type NextRequest } from "next/server";
import { requireStaff, unauthorizedResponse } from "@/lib/auth/require-staff";
import { importPlaylist, type ImportSummary } from "@/lib/m3u/importer";
import { adminDb } from "@/lib/firebase/admin";

/**
 * POST /api/playlists/merge — runs several playlist URLs through the same
 * importer used for scheduled refresh. Because every import keys off
 * `streamUrlHash` (see lib/m3u/deduplicate.ts), a channel present in two
 * merged playlists is automatically deduplicated into a single document
 * rather than creating duplicates — "merge" and "deduplicate" are the same
 * operation here by construction.
 */
export async function POST(req: NextRequest) {
  try {
    await requireStaff("admin");
  } catch {
    return unauthorizedResponse();
  }

  const { playlists, fallbackCategoryName } = (await req.json()) as {
    playlists: Array<{ name: string; url: string }>;
    fallbackCategoryName?: string;
  };

  if (!playlists?.length) {
    return NextResponse.json({ error: "playlists[] required" }, { status: 400 });
  }

  const summaries: Array<{ name: string; summary?: ImportSummary; error?: string }> = [];

  for (const playlist of playlists) {
    const sourceRef = adminDb.collection("playlistSources").doc();
    try {
      await sourceRef.set({
        id: sourceRef.id,
        name: playlist.name,
        url: playlist.url,
        fallbackCategoryName: fallbackCategoryName ?? "Uncategorized",
        refreshInterval: "1d",
        isActive: false, // merge imports are one-off; toggle on later if it should auto-refresh
        lastImportedAt: null,
        lastImportSummaryId: null,
        nextRunAt: Date.now(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      const summary = await importPlaylist({
        playlistSourceId: sourceRef.id,
        playlistUrl: playlist.url,
        fallbackCategoryName,
      });
      summaries.push({ name: playlist.name, summary });
    } catch (err) {
      summaries.push({ name: playlist.name, error: err instanceof Error ? err.message : String(err) });
    }
  }

  const totals = summaries.reduce(
    (acc, s) => ({
      created: acc.created + (s.summary?.created ?? 0),
      updated: acc.updated + (s.summary?.updated ?? 0),
      duplicatesRemoved: acc.duplicatesRemoved + (s.summary?.duplicatesInFile ?? 0),
    }),
    { created: 0, updated: 0, duplicatesRemoved: 0 }
  );

  return NextResponse.json({ summaries, totals });
}
