import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireStaff, unauthorizedResponse } from "@/lib/auth/require-staff";
import { exportToM3U } from "@/lib/m3u/exporter";
import type { Channel } from "@/lib/types/channel";

/** GET /api/playlists/export?categoryId=...&status=enabled — export the catalog as M3U. */
export async function GET(req: NextRequest) {
  try {
    await requireStaff("editor");
  } catch {
    return unauthorizedResponse();
  }

  const { searchParams } = new URL(req.url);
  const categoryId = searchParams.get("categoryId");
  const status = searchParams.get("status") ?? "enabled";

  let query = adminDb.collection("channels").where("status", "==", status);
  if (categoryId) query = query.where("categoryId", "==", categoryId);

  // For very large exports, stream in pages rather than one giant read.
  const channels: Channel[] = [];
  let last: import("firebase-admin/firestore").QueryDocumentSnapshot | undefined;
  do {
    let page = query.orderBy("name").limit(1000);
    if (last) page = page.startAfter(last);
    const snap = await page.get();
    channels.push(...snap.docs.map((d) => d.data() as Channel));
    last = snap.docs[snap.docs.length - 1];
    if (snap.docs.length < 1000) break;
  } while (last);

  const m3u = exportToM3U(channels);
  return new NextResponse(m3u, {
    headers: {
      "Content-Type": "audio/x-mpegurl",
      "Content-Disposition": `attachment; filename="export-${Date.now()}.m3u"`,
    },
  });
}
