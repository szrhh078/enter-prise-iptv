import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
import type { AnalyticsEvent } from "@/lib/types/analytics";

/** POST /api/analytics/event — lightweight beacon endpoint called from the player/search/favorites UI. */
export async function POST(req: NextRequest) {
  const body = (await req.json()) as Omit<AnalyticsEvent, "id" | "timestamp">;
  const ref = adminDb.collection("analyticsEvents").doc();
  const event: AnalyticsEvent = { ...body, id: ref.id, timestamp: Date.now() };
  await ref.set(event);

  if (event.type === "play" && event.channelId) {
    await adminDb.collection("channels").doc(event.channelId).update({
      viewCount7d: FieldValue.increment(1),
    });
  }

  return NextResponse.json({ success: true });
}
