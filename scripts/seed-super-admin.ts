/**
 * scripts/seed-super-admin.ts
 * Run ONCE after Firebase project is set up to create your first super admin.
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=YourPass123 npx tsx scripts/seed-super-admin.ts
 */
import "dotenv/config";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

if (!getApps().length) {
  initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID!,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL!,
      privateKey: process.env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, "\n"),
    }),
  });
}

const auth = getAuth();
const db = getFirestore();

async function seed() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD env vars");

  let uid: string;
  try {
    const existing = await auth.getUserByEmail(email);
    uid = existing.uid;
    console.log(`Using existing user: ${uid}`);
  } catch {
    const user = await auth.createUser({ email, password, displayName: "Super Admin" });
    uid = user.uid;
    console.log(`Created user: ${uid}`);
  }

  await auth.setCustomUserClaims(uid, { role: "super_admin" });
  await db.collection("staffUsers").doc(uid).set({
    uid, email, displayName: "Super Admin",
    role: "super_admin", isActive: true,
    createdAt: Date.now(), lastLoginAt: null,
  }, { merge: true });

  console.log(`✓ Super admin ready — log in at /admin/login with ${email}`);
}

seed().catch((e) => { console.error(e); process.exit(1); });
