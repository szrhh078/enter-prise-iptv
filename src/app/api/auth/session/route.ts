import { NextResponse, type NextRequest } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { createSessionCookie } from "@/lib/firebase/auth";
import type { StaffRole, StaffUser } from "@/lib/types/user";

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME ?? "__iptv_session";
const SESSION_DAYS = Number(process.env.SESSION_DURATION_DAYS ?? 14);

/** POST /api/auth/session — exchanges a client Firebase idToken for an HttpOnly session cookie. */
export async function POST(req: NextRequest) {
  const { idToken } = (await req.json()) as { idToken: string };
  const decoded = await adminAuth.verifyIdToken(idToken);

  const staffSnap = await adminDb.collection("staffUsers").doc(decoded.uid).get();
  if (!staffSnap.exists || !(staffSnap.data() as StaffUser).isActive) {
    return NextResponse.json({ error: "Not authorized as staff" }, { status: 403 });
  }
  const role = (staffSnap.data() as StaffUser).role as StaffRole;

  const expiresInMs = SESSION_DAYS * 24 * 60 * 60 * 1000;
  const sessionCookie = await createSessionCookie(idToken, expiresInMs);

  const res = NextResponse.json({ success: true, role });
  res.cookies.set(SESSION_COOKIE_NAME, sessionCookie, {
    httpOnly: true, secure: true, sameSite: "lax", maxAge: expiresInMs / 1000, path: "/",
  });
  res.cookies.set(`${SESSION_COOKIE_NAME}_role`, role, {
    httpOnly: false, secure: true, sameSite: "lax", maxAge: expiresInMs / 1000, path: "/",
  });

  await adminDb.collection("staffUsers").doc(decoded.uid).update({ lastLoginAt: Date.now() });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  res.cookies.delete(`${SESSION_COOKIE_NAME}_role`);
  return res;
}
