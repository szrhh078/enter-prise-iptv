import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireStaff, unauthorizedResponse } from "@/lib/auth/require-staff";
import type { Advertisement } from "@/lib/types/ads";

export async function POST(req: NextRequest) {
  try {
    await requireStaff("admin");
  } catch {
    return unauthorizedResponse();
  }
  const body = (await req.json()) as Omit<Advertisement, "id" | "impressions" | "clicks" | "createdAt" | "updatedAt">;
  const ref = adminDb.collection("ads").doc();
  const now = Date.now();
  const ad: Advertisement = { ...body, id: ref.id, impressions: 0, clicks: 0, createdAt: now, updatedAt: now };
  await ref.set(ad);
  return NextResponse.json({ ad }, { status: 201 });
}

/** PATCH /api/ads?id=... — also used for the lightweight impression/click counters from the client beacon. */
export async function PATCH(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const body = await req.json();
  if (body.event === "impression") {
    await adminDb.collection("ads").doc(id).update({ impressions: (await import("firebase-admin/firestore")).FieldValue.increment(1) });
    return NextResponse.json({ success: true });
  }
  if (body.event === "click") {
    await adminDb.collection("ads").doc(id).update({ clicks: (await import("firebase-admin/firestore")).FieldValue.increment(1) });
    return NextResponse.json({ success: true });
  }

  try {
    await requireStaff("admin");
  } catch {
    return unauthorizedResponse();
  }
  await adminDb.collection("ads").doc(id).update({ ...body, updatedAt: Date.now() });
  return NextResponse.json({ success: true });
}
