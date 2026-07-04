/**
 * scripts/import-m3u.ts
 * One-shot import of a single M3U URL, from the command line.
 *
 *   M3U_URL="https://example.com/playlist.m3u" npx tsx scripts/import-m3u.ts
 *   M3U_URL="..." CATEGORY="Sports" INTERVAL="30m" npx tsx scripts/import-m3u.ts
 */
import "dotenv/config";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { importPlaylist } from "../src/lib/m3u/importer";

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

async function run() {
  const url = process.env.M3U_URL;
  if (!url) throw new Error("Set M3U_URL environment variable");

  const category = process.env.CATEGORY ?? "General";
  const ref = db.collection("playlistSources").doc();

  console.log(`Importing ${url} …`);
  const summary = await importPlaylist({
    playlistSourceId: ref.id,
    playlistUrl: url,
    fallbackCategoryName: category,
  });

  console.log(`
  ✓ Import complete
  Total parsed  : ${summary.totalParsed}
  Duplicates    : ${summary.duplicatesInFile}
  Created       : ${summary.created}
  Updated       : ${summary.updated}
  Admin-locked  : ${summary.skippedAdminLocked} (skipped)
  Failed        : ${summary.failed}
  Duration      : ${summary.durationMs}ms
  Job ID        : ${summary.jobId}
  `);
}

run().catch((e) => { console.error(e); process.exit(1); });
