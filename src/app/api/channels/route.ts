import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireStaff, unauthorizedResponse, UnauthorizedError } from "@/lib/auth/require-staff";
import { slugify, hashStreamUrl } from "@/lib/m3u/deduplicate";
import { initialHealth } from "@/lib/player/health-scoring";
import { ADMIN_TABLE_PAGE_SIZE } from "@/lib/utils/constants";
import type { Channel } from "@/lib/types/channel";

/**
 * GET /api/channels — server-side search/filter/paginate for the admin
 * channel table (the public site reads Firestore directly via lib/queries
 * for cheaper, cache-friendly reads; this route exists for admin-only
 * server-side full-text-ish filtering across name/category/country/status).
 */
export async function GET(request: NextRequest) {
  try {
    await requireStaff("editor");
  } catch (e) {
    if (e instanceof UnauthorizedError) return unauthorizedResponse();
    throw e;
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("q")?.toLowerCase() ?? "";
  const categoryId = searchParams.get("categoryId");
  const status = searchParams.get("status");
  const cursor = searchParams.get("cursor");

  let query = adminDb.collection("channels").orderBy("name").limit(ADMIN_TABLE_PAGE_SIZE);
  if (categoryId) query = adminDb.collection("channels").where("categoryId", "==", categoryId).orderBy("name").limit(ADMIN_TABLE_PAGE_SIZE);
  if (status) query = query.where("status", "==", status);
  if (cursor) query = query.startAfter(cursor);

  const snap = await query.get();
  let channels = snap.docs.map((d) => d.data() as Channel);

  // Lightweight server-side substring filter (full fuzzy search lives client-side / hosted engine)
  if (search) {
    channels = channels.filter(
      (c) => c.name.toLowerCase().includes(search) || c.categoryName.toLowerCase().includes(search)
    );
  }

  return NextResponse.json({
    channels,
    nextCursor: snap.docs.length === ADMIN_TABLE_PAGE_SIZE ? channels[channels.length - 1]?.name : null,
  });
}

/** POST /api/channels — create a custom (admin-authored) channel. */
export async function POST(request: NextRequest) {
  let staff;
  try {
    staff = await requireStaff("editor");
  } catch {
    return unauthorizedResponse();
  }

  const body = await request.json();
  const now = Date.now();
  const ref = adminDb.collection("channels").doc();
  const primaryUrl = body.sources?.[0]?.url ?? "";

  const channel: Channel = {
    id: ref.id,
    name: body.name,
    slug: slugify(body.name),
    logoUrl: body.logoUrl,
    categoryId: body.categoryId,
    categoryName: body.categoryName,
    country: body.country ?? "UN",
    language: body.language ?? "und",
    tags: body.tags ?? [],
    channelNumber: body.channelNumber,
    sources: (body.sources ?? []).map((s: { url: string; format?: string }, idx: number) => ({
      id: `${ref.id}-${idx}`,
      priority: idx,
      url: s.url,
      format: s.format ?? "hls",
      addedBy: "admin",
      isAdminOverride: true,
      health: initialHealth(),
      createdAt: now,
      updatedAt: now,
    })),
    playerEngineOverride: body.playerEngineOverride,
    status: "enabled",
    overallHealth: "unknown",
    streamUrlHash: primaryUrl ? hashStreamUrl(primaryUrl) : ref.id,
    isAdminOverride: true,
    isCustom: true,
    viewCount7d: 0,
    favoriteCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await ref.set(channel);
  await adminDb.collection("customChannels").doc(ref.id).set(channel);
  void staff; // staff identity available for future audit logging

  return NextResponse.json({ channel }, { status: 201 });
}
