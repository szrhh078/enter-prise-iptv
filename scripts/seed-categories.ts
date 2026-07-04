import "dotenv/config";
import { cert, getApps, initializeApp } from "firebase-admin/app";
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

const db = getFirestore();

const CATEGORIES = [
  "Sports", "Bangla", "News", "Entertainment", "Movies",
  "Kids", "Music", "Documentary", "Religious", "General",
  "Cricket", "Football", "Gaming",
];

async function seed() {
  const batch = db.batch();
  const now = Date.now();
  for (let i = 0; i < CATEGORIES.length; i++) {
    const name = CATEGORIES[i]!;
    const slug = name.toLowerCase().replace(/\s+/g, "-");
    const ref = db.collection("categories").doc(slug);
    batch.set(ref, { id: slug, name, slug, order: i, channelCount: 0, createdAt: now, updatedAt: now }, { merge: true });
    console.log(`  ✓ ${name}`);
  }
  await batch.commit();
  console.log("Categories seeded.");
}

seed().catch((e) => { console.error(e); process.exit(1); });
