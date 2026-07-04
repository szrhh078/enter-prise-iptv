/** `analyticsEvents/{eventId}` — raw, append-only, written by client beacons */
export interface AnalyticsEvent {
  id: string;
  type: "play" | "stop" | "error" | "favorite" | "search";
  channelId?: string;
  channelName?: string;
  sessionId: string;
  userId?: string | null;
  country: string;
  device: "mobile" | "tablet" | "desktop";
  playerEngine?: string;
  watchDurationMs?: number;
  errorMessage?: string;
  timestamp: number;
}

/**
 * `analyticsDaily/{YYYY-MM-DD}` — pre-aggregated rollup written by a
 * scheduled Cloud Function (see functions/src/aggregateAnalytics.ts).
 * The admin dashboard reads this instead of scanning raw events.
 */
export interface AnalyticsDaily {
  date: string; // YYYY-MM-DD
  activeUsers: number;
  totalPlays: number;
  totalWatchMs: number;
  topChannels: Array<{ channelId: string; name: string; plays: number }>;
  topCountries: Array<{ country: string; users: number }>;
  avgUptimePercent: number;
}
