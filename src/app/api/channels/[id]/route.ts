import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireStaff, unauthorizedResponse } from "@/lib/auth/require-staff";

/** GET — fetch one channel (admin detail view) */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const snap = await adminDb.collection("channels").doc(id).get();
  if (!snap.exists) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ channel: snap.data() });
}

/**
 * PATCH — edit a channel. Any admin edit through this route automatically
 * sets `isAdminOverride: true` so the scheduled M3U importer will never
 * silently revert it (per the "admin overrides never overwritten" rule).
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireStaff("editor");
  } catch {
    return unauthorizedResponse();
  }
  const { id } = await params;
  const updates = await req.json();

  await adminDb.collection("channels").doc(id).update({
    ...updates,
    isAdminOverride: true,
    updatedAt: Date.now(),
  });

  const updated = await adminDb.collection("channels").doc(id).get();
  return NextResponse.json({ channel: updated.data() });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireStaff("admin");
  } catch {
    return unauthorizedResponse();
  }
  const { id } = await params;
  await adminDb.collection("channels").doc(id).delete();
  await adminDb.collection("streamHealth").doc(id).delete();
  return NextResponse.json({ success: true });
}
