import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireStaff, unauthorizedResponse } from "@/lib/auth/require-staff";
import type { Headline } from "@/lib/types/headline";

export async function POST(req: NextRequest) {
  try {
    await requireStaff("moderator");
  } catch {
    return unauthorizedResponse();
  }
  const body = (await req.json()) as Omit<Headline, "id" | "createdAt" | "updatedAt">;
  const ref = adminDb.collection("headlines").doc();
  const now = Date.now();
  const headline: Headline = { ...body, id: ref.id, createdAt: now, updatedAt: now };
  await ref.set(headline);
  return NextResponse.json({ headline }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  try {
    await requireStaff("moderator");
  } catch {
    return unauthorizedResponse();
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const body = await req.json();
  await adminDb.collection("headlines").doc(id).update({ ...body, updatedAt: Date.now() });
  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest) {
  try {
    await requireStaff("moderator");
  } catch {
    return unauthorizedResponse();
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await adminDb.collection("headlines").doc(id).delete();
  return NextResponse.json({ success: true });
}
