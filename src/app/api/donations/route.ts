import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireStaff, unauthorizedResponse } from "@/lib/auth/require-staff";
import type { DonationMethod } from "@/lib/types/donation";

/** Admin CRUD for donation methods — public donation page reads directly from Firestore (lib/queries/donations.ts). */
export async function POST(req: NextRequest) {
  try {
    await requireStaff("admin");
  } catch {
    return unauthorizedResponse();
  }
  const body = (await req.json()) as Omit<DonationMethod, "id" | "createdAt" | "updatedAt">;
  const ref = adminDb.collection("donationMethods").doc();
  const now = Date.now();
  const method: DonationMethod = { ...body, id: ref.id, createdAt: now, updatedAt: now };
  await ref.set(method);
  return NextResponse.json({ method }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  try {
    await requireStaff("admin");
  } catch {
    return unauthorizedResponse();
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await adminDb.collection("donationMethods").doc(id).update({ ...(await req.json()), updatedAt: Date.now() });
  return NextResponse.json({ success: true });
}
