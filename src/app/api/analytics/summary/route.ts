import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireStaff, unauthorizedResponse } from "@/lib/auth/require-staff";
import type { AnalyticsDaily } from "@/lib/types/analytics";

/**
 * GET /api/analytics/summary?days=7 — reads pre-aggregated daily rollups
 * (written by the `aggregateAnalyticsDaily` scheduled Cloud Function, see
 * functions/src/aggregateAnalytics.ts) rather than scanning raw events,
 * which keeps this fast regardless of how many raw events have accumulated.
 */
export async function GET(req: NextRequest) {
  try {
    await requireStaff("moderator");
  } catch {
    return unauthorizedResponse();
  }

  const { searchParams } = new URL(req.url);
  const days = Number(searchParams.get("days") ?? 7);

  const snap = await adminDb.collection("analyticsDaily").orderBy("date", "desc").limit(days).get();
  const rollups = snap.docs.map((d) => d.data() as AnalyticsDaily).reverse();

  return NextResponse.json({ rollups });
}
