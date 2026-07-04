import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

admin.initializeApp();
const db = admin.firestore();

// ─────────────────────────────────────────────────────────────────────────────
// 1. Daily analytics aggregation
//    Scheduled every day at 00:05 UTC to roll up the previous day's raw
//    analyticsEvents into a single analyticsDaily/{YYYY-MM-DD} document.
//    The admin dashboard reads these rollups instead of scanning raw events,
//    keeping analytics reads fast at any event volume.
// ─────────────────────────────────────────────────────────────────────────────
export const aggregateAnalyticsDaily = functions.scheduler
  .onSchedule({ schedule: "5 0 * * *", timeZone: "UTC" })
  .onRun(async () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dateStr = yesterday.toISOString().split("T")[0]!;

    const startMs = new Date(dateStr + "T00:00:00Z").getTime();
    const endMs = startMs + 86_400_000;

    const snap = await db
      .collection("analyticsEvents")
      .where("timestamp", ">=", startMs)
      .where("timestamp", "<", endMs)
      .get();

    const events = snap.docs.map((d) => d.data());

    // Unique session IDs → active user count
    const sessions = new Set<string>(events.map((e) => e.sessionId as string));
    const plays = events.filter((e) => e.type === "play");

    // Total watch time
    const totalWatchMs = (plays as Array<{ watchDurationMs?: number }>).reduce(
      (acc, e) => acc + (e.watchDurationMs ?? 0),
      0
    );

    // Top channels
    const channelCounts = new Map<string, { name: string; plays: number }>();
    for (const e of plays) {
      const id = e.channelId as string | undefined;
      if (!id) continue;
      const existing = channelCounts.get(id);
      if (existing) existing.plays++;
      else channelCounts.set(id, { name: (e.channelName as string) ?? id, plays: 1 });
    }
    const topChannels = [...channelCounts.entries()]
      .sort((a, b) => b[1].plays - a[1].plays)
      .slice(0, 20)
      .map(([channelId, v]) => ({ channelId, ...v }));

    // Top countries
    const countryCounts = new Map<string, number>();
    for (const e of events) {
      const c = (e.country as string) ?? "UN";
      countryCounts.set(c, (countryCounts.get(c) ?? 0) + 1);
    }
    const topCountries = [...countryCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([country, users]) => ({ country, users }));

    // Average stream uptime from streamHealth collection
    const healthSnap = await db.collection("streamHealth").limit(500).get();
    const uptimes: number[] = [];
    healthSnap.forEach((d) => {
      const sources = (d.data().sources as Array<{ uptimePercent?: number }>) ?? [];
      const best = Math.max(...sources.map((s) => s.uptimePercent ?? 0));
      if (best > 0) uptimes.push(best);
    });
    const avgUptimePercent =
      uptimes.length > 0 ? uptimes.reduce((a, b) => a + b, 0) / uptimes.length : 100;

    await db.collection("analyticsDaily").doc(dateStr).set({
      date: dateStr,
      activeUsers: sessions.size,
      totalPlays: plays.length,
      totalWatchMs,
      topChannels,
      topCountries,
      avgUptimePercent: Math.round(avgUptimePercent),
    });

    functions.logger.info(`Analytics rollup for ${dateStr}: ${sessions.size} users, ${plays.length} plays`);
  });

// ─────────────────────────────────────────────────────────────────────────────
// 2. Scheduled playlist sync (fallback for when Vercel Cron is not available)
//    Runs every 5 minutes and calls the Next.js /api/playlists/sync route.
//    Only needed if the platform is hosted on Firebase Hosting, not Vercel.
// ─────────────────────────────────────────────────────────────────────────────
export const scheduledPlaylistSync = functions.scheduler
  .onSchedule({ schedule: "*/5 * * * *", timeZone: "UTC" })
  .onRun(async () => {
    const appUrl = process.env.APP_URL;
    const cronSecret = process.env.CRON_SECRET;

    if (!appUrl || !cronSecret) {
      functions.logger.warn("APP_URL or CRON_SECRET not set — skipping scheduled playlist sync");
      return;
    }

    const res = await fetch(`${appUrl}/api/playlists/sync`, {
      headers: { Authorization: `Bearer ${cronSecret}` },
    });

    functions.logger.info(`Playlist sync result: HTTP ${res.status}`);
  });

// ─────────────────────────────────────────────────────────────────────────────
// 3. Category channel-count denoormalizer
//    Triggers on channel writes to keep categories.channelCount accurate.
// ─────────────────────────────────────────────────────────────────────────────
export const updateCategoryCount = functions.firestore
  .document("channels/{channelId}")
  .onWrite(async (change) => {
    const before = change.before.data();
    const after = change.after.data();

    const affectedCategories = new Set<string>();
    if (before?.categoryId) affectedCategories.add(before.categoryId as string);
    if (after?.categoryId) affectedCategories.add(after.categoryId as string);

    for (const categoryId of affectedCategories) {
      const snap = await db
        .collection("channels")
        .where("categoryId", "==", categoryId)
        .where("status", "==", "enabled")
        .count()
        .get();

      await db.collection("categories").doc(categoryId).update({
        channelCount: snap.data().count,
        updatedAt: Date.now(),
      });
    }
  });

// ─────────────────────────────────────────────────────────────────────────────
// 4. Channel favoriteCount denoormalization
//    Maintains the channel.favoriteCount field used for "Most Favorited" sorts.
// ─────────────────────────────────────────────────────────────────────────────
export const updateFavoriteCount = functions.firestore
  .document("users/{uid}/favorites/{channelId}")
  .onWrite(async (change, context) => {
    const channelId = context.params.channelId as string;
    const snap = await db
      .collectionGroup("favorites")
      .where("channelId", "==", channelId)
      .count()
      .get();

    await db.collection("channels").doc(channelId).update({
      favoriteCount: snap.data().count,
    }).catch(() => void 0); // channel may have been deleted
  });
