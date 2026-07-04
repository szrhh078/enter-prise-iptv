import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireStaff, unauthorizedResponse } from "@/lib/auth/require-staff";
import { parseJSONPlaylist } from "@/lib/m3u/json-parser";
import { detectStreamFormat } from "@/lib/m3u/parser";
import { hashStreamUrl, slugify } from "@/lib/m3u/deduplicate";
import { initialHealth } from "@/lib/player/health-scoring";
import type { Channel, ChannelSource } from "@/lib/types/channel";

export async function POST(req: NextRequest) {
  try { await requireStaff("admin"); } catch { return unauthorizedResponse(); }

  const body = await req.json() as { url: string; name: string; fallbackCategoryName?: string };
  const res = await fetch(body.url, { cache: "no-store" });
  if (!res.ok) return NextResponse.json({ error: `Fetch failed: HTTP ${res.status}` }, { status: 502 });

  const entries = parseJSONPlaylist(await res.text());
  const now = Date.now();
  const CHUNK = 450;
  let created = 0, updated = 0;

  const catSnap = await adminDb.collection("categories").get();
  const catMap = new Map<string, string>();
  catSnap.forEach((d) => catMap.set((d.data().name as string).toLowerCase(), d.id));

  for (let i = 0; i < entries.length; i += CHUNK) {
    const slice = entries.slice(i, i + CHUNK);
    const hashes = slice.map((e) => hashStreamUrl(e.url));
    const existingMap = new Map<string, Channel>();
    for (let j = 0; j < hashes.length; j += 30) {
      const snap = await adminDb.collection("channels")
        .where("streamUrlHash", "in", hashes.slice(j, j + 30)).get();
      snap.forEach((d) => existingMap.set(d.data().streamUrlHash as string, d.data() as Channel));
    }

    const batch = adminDb.batch();
    for (const entry of slice) {
      if (!entry.url) continue;
      const hash = hashStreamUrl(entry.url);
      const existing = existingMap.get(hash);
      if (existing?.isAdminOverride) continue;

      const categoryId = (entry.group && catMap.get(entry.group.toLowerCase()))
        || catMap.get((body.fallbackCategoryName ?? "general").toLowerCase())
        || "general";

      const source: ChannelSource = {
        id: hash.slice(0, 12), priority: 0,
        url: entry.url, format: detectStreamFormat(entry.url),
        addedBy: "import", isAdminOverride: false,
        health: initialHealth(),
        createdAt: existing?.sources[0]?.createdAt ?? now, updatedAt: now,
      };

      const ref = adminDb.collection("channels").doc(existing?.id ?? adminDb.collection("channels").doc().id);
      batch.set(ref, {
        id: ref.id, name: entry.name, slug: slugify(entry.name),
        logoUrl: entry.logo ?? null, categoryId,
        categoryName: entry.group ?? body.fallbackCategoryName ?? "General",
        country: entry.country ?? "UN", language: entry.language ?? "und", tags: [],
        sources: existing ? [source, ...existing.sources.filter((s) => s.priority !== 0)] : [source],
        status: existing?.status ?? "enabled", overallHealth: "unknown",
        streamUrlHash: hash, isAdminOverride: false, isCustom: false,
        viewCount7d: existing?.viewCount7d ?? 0, favoriteCount: existing?.favoriteCount ?? 0,
        createdAt: existing?.createdAt ?? now, updatedAt: now,
      } satisfies Partial<Channel>, { merge: true });
      existing ? updated++ : created++;
    }
    await batch.commit();
  }
  return NextResponse.json({ created, updated, total: entries.length });
}
