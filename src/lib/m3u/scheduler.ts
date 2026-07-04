export type RefreshInterval = "5m" | "15m" | "30m" | "1h" | "1d";

export const REFRESH_INTERVAL_MS: Record<RefreshInterval, number> = {
  "5m": 5 * 60_000,
  "15m": 15 * 60_000,
  "30m": 30 * 60_000,
  "1h": 60 * 60_000,
  "1d": 24 * 60 * 60_000,
};

export const REFRESH_INTERVAL_LABELS: Record<RefreshInterval, string> = {
  "5m": "Every 5 minutes",
  "15m": "Every 15 minutes",
  "30m": "Every 30 minutes",
  "1h": "Hourly",
  "1d": "Daily",
};

/** `playlistSources/{id}` document shape — admin-configured M3U import job */
export interface PlaylistSource {
  id: string;
  name: string;
  url: string;
  fallbackCategoryName: string;
  refreshInterval: RefreshInterval;
  isActive: boolean;
  lastImportedAt: number | null;
  lastImportSummaryId: string | null;
  nextRunAt: number;
  createdAt: number;
  updatedAt: number;
}

/** Used by the cron route handler to decide which playlist sources are due. */
export function isDue(source: PlaylistSource, now = Date.now()): boolean {
  return source.isActive && now >= source.nextRunAt;
}

export function computeNextRunAt(interval: RefreshInterval, from = Date.now()): number {
  return from + REFRESH_INTERVAL_MS[interval];
}
