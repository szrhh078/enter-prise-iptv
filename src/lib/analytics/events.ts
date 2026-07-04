"use client";

import { track } from "@/lib/firebase/client";

/**
 * All Firebase Analytics + Firestore beacon events go through these
 * typed wrappers so we never mis-spell an event name or param key.
 *
 * Firebase Analytics auto-forwards events with measurementId G-KG6YT188G9
 * to Google Analytics 4 in real-time — appearing in the GA4 dashboard within
 * seconds (DebugView) or within the standard ~24 h aggregation window.
 */

// ─── Viewing ──────────────────────────────────────────────────────────────────

export function trackChannelPlay(params: {
  channelId: string;
  channelName: string;
  categoryName?: string;
  engine?: string;
  sourceIndex?: number;
}) {
  track("channel_play", {
    channel_id:    params.channelId,
    channel_name:  params.channelName,
    category:      params.categoryName ?? "unknown",
    player_engine: params.engine ?? "unknown",
    source_index:  params.sourceIndex ?? 0,
  });
  // Also hit the Firestore beacon so admin analytics picks it up
  beacon("play", params.channelId, params.channelName, { playerEngine: params.engine });
}

export function trackChannelStop(params: {
  channelId: string;
  channelName: string;
  durationMs: number;
}) {
  track("channel_stop", {
    channel_id:   params.channelId,
    channel_name: params.channelName,
    duration_ms:  params.durationMs,
  });
}

export function trackFailover(params: {
  channelId: string;
  fromSourceIndex: number;
  toSourceIndex: number;
  reason: string;
}) {
  track("source_failover", {
    channel_id:        params.channelId,
    from_source_index: params.fromSourceIndex,
    to_source_index:   params.toSourceIndex,
    reason:            params.reason,
  });
}

export function trackStreamError(params: {
  channelId: string;
  channelName: string;
  errorKind: string;
  engine?: string;
}) {
  track("stream_error", {
    channel_id:   params.channelId,
    channel_name: params.channelName,
    error_kind:   params.errorKind,
    engine:       params.engine ?? "unknown",
  });
  beacon("error", params.channelId, params.channelName, {
    errorMessage: params.errorKind,
    playerEngine: params.engine,
  });
}

// ─── Search ───────────────────────────────────────────────────────────────────

export function trackSearch(params: { query: string; resultCount: number }) {
  track("search", {
    search_term:   params.query,
    result_count:  params.resultCount,
  });
  beacon("search", undefined, undefined, { errorMessage: params.query });
}

// ─── Engagement ───────────────────────────────────────────────────────────────

export function trackFavorite(params: {
  channelId: string;
  channelName: string;
  action: "add" | "remove";
}) {
  track("favorite_toggle", {
    channel_id:   params.channelId,
    channel_name: params.channelName,
    action:       params.action,
  });
  if (params.action === "add") {
    beacon("favorite", params.channelId, params.channelName);
  }
}

// ─── Internal Firestore beacon ─────────────────────────────────────────────────
// The admin /analytics page reads these; GA4 reads the track() calls above.

function beacon(
  type: "play" | "stop" | "error" | "favorite" | "search",
  channelId?: string,
  channelName?: string,
  extra?: Record<string, string | number | undefined>
) {
  const sessionId = getSessionId();
  const country = (typeof navigator !== "undefined"
    ? Intl.DateTimeFormat().resolvedOptions().timeZone
    : "Unknown");

  fetch("/api/analytics/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,           // survives tab close (for stop events)
    body: JSON.stringify({
      type,
      channelId,
      channelName,
      sessionId,
      country,
      device: getDeviceType(),
      ...extra,
      timestamp: Date.now(),
    }),
  }).catch(() => void 0);
}

function getSessionId(): string {
  try {
    const key = "__iptv_sid";
    let id = sessionStorage.getItem(key);
    if (!id) { id = crypto.randomUUID(); sessionStorage.setItem(key, id); }
    return id;
  } catch { return "anon"; }
}

function getDeviceType(): "mobile" | "tablet" | "desktop" {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth;
  if (w < 640) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}
