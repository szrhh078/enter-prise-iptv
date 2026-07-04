import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME ?? "__iptv_session";
const STAFF_ROLES = new Set(["super_admin", "admin", "moderator", "editor"]);

/**
 * Edge-safe gate: we can't verify a Firebase session cookie's signature in
 * the Edge runtime (firebase-admin needs Node APIs), so middleware does a
 * lightweight presence + role-claim shape check, and every admin Route
 * Handler / Server Component performs the real `verifySessionCookie` call
 * via lib/firebase/admin.ts. This two-layer approach keeps the fast path
 * cheap while keeping the security boundary in Node-runtime code.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!pathname.startsWith("/admin") || pathname.startsWith("/admin/login")) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) {
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Role claim is mirrored into a non-HttpOnly companion cookie at login
  // time purely so middleware can make a fast routing decision; the
  // authoritative check still happens server-side per request.
  const roleHint = request.cookies.get(`${SESSION_COOKIE_NAME}_role`)?.value;
  if (roleHint && !STAFF_ROLES.has(roleHint)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
