import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireStaff, unauthorizedResponse } from "@/lib/auth/require-staff";
import { importPlaylist } from "@/lib/m3u/importer";
import { computeNextRunAt, type PlaylistSource } from "@/lib/m3u/scheduler";

/** POST /api/playlists/import — register a new M3U source AND/OR trigger an immediate run. */
export async function POST(req: NextRequest) {
  try {
    await requireStaff("admin");
  } catch {
    return unauthorizedResponse();
  }

  const body = (await req.json()) as {
    playlistSourceId?: string;
    name: string;
    url: string;
    fallbackCategoryName?: string;
    refreshInterval: PlaylistSource["refreshInterval"];
  };

  const now = Date.now();
  const ref = body.playlistSourceId
    ? adminDb.collection("playlistSources").doc(body.playlistSourceId)
    : adminDb.collection("playlistSources").doc();

  const source: PlaylistSource = {
    id: ref.id,
    name: body.name,
    url: body.url,
    fallbackCategoryName: body.fallbackCategoryName ?? "Uncategorized",
    refreshInterval: body.refreshInterval,
    isActive: true,
    lastImportedAt: null,
    lastImportSummaryId: null,
    nextRunAt: computeNextRunAt(body.refreshInterval, now),
    createdAt: now,
    updatedAt: now,
  };
  await ref.set(source, { merge: true });

  const summary = await importPlaylist({
    playlistSourceId: ref.id,
    playlistUrl: body.url,
    fallbackCategoryName: body.fallbackCategoryName,
  });

  await ref.update({
    lastImportedAt: Date.now(),
    lastImportSummaryId: summary.jobId,
    nextRunAt: computeNextRunAt(body.refreshInterval),
  });

  return NextResponse.json({ playlistSource: source, summary });
}
