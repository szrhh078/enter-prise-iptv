/**
 * Channel & Source schema.
 *
 * Firestore collection: `channels/{channelId}`
 * Designed for 100,000+ documents: flat fields used for indexed queries
 * (categoryId, country, status, sourcePlaylistId) instead of nested maps,
 * so composite indexes (see firestore.indexes.json) stay cheap.
 */

export type StreamFormat = "hls" | "dash" | "progressive" | "unknown";

export type PlayerEngineId = "hls.js" | "native" | "video.js" | "shaka";

export type SourceHealthStatus =
  | "online"
  | "offline"
  | "slow"
  | "geo_blocked"
  | "expired"
  | "broken_manifest"
  | "unknown";

/** A single playable URL for a channel. Up to 1 primary + 5 backups. */
export interface ChannelSource {
  id: string;
  /** 0 = primary, 1-5 = backup priority order */
  priority: 0 | 1 | 2 | 3 | 4 | 5;
  url: string;
  format: StreamFormat;
  /** Optional per-source engine override; falls back to channel/global default */
  playerEngine?: PlayerEngineId;
  headers?: Record<string, string>;
  drm?: {
    type: "widevine" | "playready" | "fairplay" | "clearkey";
    licenseUrl: string;
    certificateUrl?: string;
  };
  /** Health scoring — written exclusively by the monitoring service (server-side) */
  health: {
    status: SourceHealthStatus;
    score: number; // 0-100 rolling health score
    uptimePercent: number; // rolling 7-day uptime
    lastOnlineAt: number | null; // epoch ms
    lastFailureAt: number | null;
    failureCount: number;
    consecutiveFailures: number;
    avgResponseMs: number | null;
    lastCheckedAt: number | null;
    lastError?: string;
  };
  addedBy: "import" | "admin";
  isAdminOverride: boolean; // true = protected from auto-update overwrite
  createdAt: number;
  updatedAt: number;
}

export interface Channel {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  categoryId: string;
  categoryName: string; // denormalized for fast render without joins
  country: string; // ISO 3166-1 alpha-2
  language: string; // ISO 639-1
  tags: string[];
  channelNumber?: number;

  /** Primary + up to 5 backups, sorted by priority ascending. */
  sources: ChannelSource[];

  /** Resolved engine for this channel: explicit override > global default */
  playerEngineOverride?: PlayerEngineId;

  status: "enabled" | "disabled";
  /** Aggregated from sources[].health for quick list-view rendering */
  overallHealth: SourceHealthStatus;

  /** Provenance — which M3U import created/last-touched this doc */
  sourcePlaylistId?: string;
  streamUrlHash: string; // hash of primary url, used for de-dup on import

  /**
   * Admin edits are sticky: when true, scheduled M3U refresh will SKIP
   * overwriting name/logo/category/sources for this channel, but may still
   * append newly discovered backup URLs as additional candidates.
   */
  isAdminOverride: boolean;

  isCustom: boolean; // created manually by admin, not from any M3U
  epgId?: string; // optional EPG/XMLTV channel id mapping

  viewCount7d: number; // denormalized rolling counter for "Most Watched"
  favoriteCount: number;

  createdAt: number;
  updatedAt: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  order: number;
  channelCount: number; // denormalized counter, maintained by Cloud Function
  createdAt: number;
  updatedAt: number;
}

/** `customChannels/{id}` — fully admin-authored, never touched by import */
export type CustomChannel = Channel;

/**
 * `sourceOverrides/{channelId}` — optional separate collection used when an
 * admin wants to override JUST the sources of an imported channel without
 * converting the whole document into an admin-locked record. Merged at
 * read-time by `lib/m3u/importer.ts` and the channels API.
 */
export interface SourceOverride {
  channelId: string;
  sources: ChannelSource[];
  updatedBy: string;
  updatedAt: number;
}

/** `playerPreferences/global` and `playerPreferences/channel_{id}` */
export interface PlayerPreferences {
  scope: "global" | string; // "global" or `channel_${channelId}`
  defaultEngine: PlayerEngineId;
  fallbackOrder: PlayerEngineId[]; // tried in order if default fails to attach
  autoFailoverEnabled: boolean;
  maxRetriesPerSource: number;
  retryBackoffMs: number;
  updatedAt: number;
}
