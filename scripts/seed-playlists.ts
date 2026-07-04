/**
 * scripts/seed-playlists.ts
 * ─────────────────────────
 * Registers the pre-configured M3U/JSON sources from the project repo
 * into Firestore and immediately runs an import for each one.
 *
 * Run once after deployment:
 *   npx tsx scripts/seed-playlists.ts
 *
 * Environment: requires FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL /
 * FIREBASE_PRIVATE_KEY to be set (same as .env.local for the API).
 */

import "dotenv/config";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import type { PlaylistSource, RefreshInterval } from "../src/lib/m3u/scheduler";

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

const SOURCES: Array<{ name: string; url: string; fallbackCategoryName: string; refreshInterval: RefreshInterval }> = [
  {
    name: "Bangla Channels",
    url: "https://raw.githubusercontent.com/szrhh078/fifa-iptv-links/master/data/bangla.m3u",
    fallbackCategoryName: "Bangla",
    refreshInterval: "1h",
  },
  {
    name: "General Channels",
    url: "https://raw.githubusercontent.com/szrhh078/fifa-iptv-links/master/data/channels.m3u",
    fallbackCategoryName: "General",
    refreshInterval: "1h",
  },
  {
    name: "FIFA / Football",
    url: "https://raw.githubusercontent.com/szrhh078/fifa-iptv-links/master/data/fifa.m3u",
    fallbackCategoryName: "Sports",
    refreshInterval: "5m",   // sports events change fastest → shortest refresh
  },
  {
    name: "Sports",
    url: "https://raw.githubusercontent.com/szrhh078/fifa-iptv-links/master/data/sports.m3u",
    fallbackCategoryName: "Sports",
    refreshInterval: "15m",
  },
];

async function seed() {
  console.log("Seeding playlist sources…");
  const now = Date.now();
  const batch = db.batch();

  for (const s of SOURCES) {
    const ref = db.collection("playlistSources").doc();
    const doc: PlaylistSource = {
      id: ref.id,
      name: s.name,
      url: s.url,
      fallbackCategoryName: s.fallbackCategoryName,
      refreshInterval: s.refreshInterval,
      isActive: true,
      lastImportedAt: null,
      lastImportSummaryId: null,
      nextRunAt: now, // Mark as due immediately so the first cron run imports them
      createdAt: now,
      updatedAt: now,
    };
    batch.set(ref, doc);
    console.log(`  ✓ Registered: ${s.name} (${ref.id})`);
  }

  await batch.commit();
  console.log("Done. Trigger /api/playlists/sync to import now, or wait for the cron.");
}

seed().catch((err) => { console.error(err); process.exit(1); });
