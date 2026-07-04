import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { importPlaylist } from "@/lib/m3u/importer";
import { isDue, computeNextRunAt, type PlaylistSource } from "@/lib/m3u/scheduler";

/**
 * GET /api/playlists/sync — the scheduled-refresh cron target.
 * Configure as a Vercel Cron (every 5 min, see vercel.json) hitting this
 * route with the `Authorization: Bearer ${CRON_SECRET}` header, OR as the
 * `scheduledPlaylistSync` Cloud Function on Firebase (functions/src/index.ts)
 * which calls the same underlying lib/m3u/importer.ts logic directly.
 */
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const snap = await adminDb.collection("playlistSources").where("isActive", "==", true).get();
  const due = snap.docs.map((d) => d.data() as PlaylistSource).filter((s) => isDue(s));

  const results = [];
  for (const source of due) {
    try {
      const summary = await importPlaylist({
        playlistSourceId: source.id,
        playlistUrl: source.url,
        fallbackCategoryName: source.fallbackCategoryName,
      });
      await adminDb.collection("playlistSources").doc(source.id).update({
        lastImportedAt: Date.now(),
        lastImportSummaryId: summary.jobId,
        nextRunAt: computeNextRunAt(source.refreshInterval),
      });
      results.push({ sourceId: source.id, ok: true, summary });
    } catch (err) {
      results.push({ sourceId: source.id, ok: false, error: String(err) });
    }
  }

  return NextResponse.json({ checked: snap.size, due: due.length, results });
}
