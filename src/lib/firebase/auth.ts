import { adminAuth } from "./admin";
import type { StaffRole } from "@/lib/types/user";

/** Mints a custom claim on a Firebase user so Firestore rules can read `request.auth.token.role`. */
export async function setStaffRole(uid: string, role: StaffRole) {
  await adminAuth.setCustomUserClaims(uid, { role });
}

export async function verifySessionCookie(sessionCookie: string) {
  return adminAuth.verifySessionCookie(sessionCookie, true);
}

export async function createSessionCookie(idToken: string, expiresInMs: number) {
  return adminAuth.createSessionCookie(idToken, { expiresIn: expiresInMs });
}
