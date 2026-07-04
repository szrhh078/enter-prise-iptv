import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { verifySessionCookie } from "@/lib/firebase/auth";
import type { StaffRole } from "@/lib/types/user";

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME ?? "__iptv_session";
const ROLE_RANK: Record<StaffRole, number> = { super_admin: 0, admin: 1, moderator: 2, editor: 3 };

export class UnauthorizedError extends Error {}

/** Verifies the session cookie server-side and enforces a minimum role rank. Throws on failure. */
export async function requireStaff(minimumRole: StaffRole = "editor") {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) throw new UnauthorizedError("No session");

  const decoded = await verifySessionCookie(sessionCookie);
  const role = decoded.role as StaffRole | undefined;
  if (!role || ROLE_RANK[role] > ROLE_RANK[minimumRole]) {
    throw new UnauthorizedError("Insufficient role");
  }
  return { uid: decoded.uid, email: decoded.email as string | undefined, role };
}

export function unauthorizedResponse() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
