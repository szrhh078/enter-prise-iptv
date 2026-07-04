import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import type { Channel, ChannelSource, SourceHealthStatus } from "@/lib/types/channel";
import { computeHealthScore } from "@/lib/player/health-scoring";

const PROBE_TIMEOUT_MS = Number(process.env.STREAM_PROBE_TIMEOUT_MS ?? 8000);
const SLOW_THRESHOLD_MS = 3000;

export interface ProbeResult {
  status: SourceHealthStatus;
  responseMs: number;
  error?: string;
}

/**
 * Probes a single stream URL. Distinguishes the 5 failure classes the spec
 * requires:
 *  - offline: connection refused / timeout / 5xx
 *  - expired: 404 / 410
 *  - geo_blocked: 403 with no body, or redirect to a geo-block landing page
 *  - slow: responds, but past SLOW_THRESHOLD_MS
 *  - broken_manifest: 200 OK but body isn't a valid HLS/DASH manifest
 */
export async function probeSource(source: ChannelSource): Promise<ProbeResult> {
  const startedAt = performance.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

  try {
    const res = await fetch(source.url, {
      method: "GET",
      headers: source.headers,
      signal: controller.signal,
      redirect: "follow",
    });
    const responseMs = Math.round(performance.now() - startedAt);

    if (res.status === 403) return { status: "geo_blocked", responseMs, error: "HTTP 403" };
    if (res.status === 404 || res.status === 410)
      return { status: "expired", responseMs, error: `HTTP ${res.status}` };
    if (res.status >= 500) return { status: "offline", responseMs, error: `HTTP ${res.status}` };
    if (!res.ok) return { status: "offline", responseMs, error: `HTTP ${res.status}` };

    const body = await res.text();
    if (!isValidManifest(body, source.format)) {
      return { status: "broken_manifest", responseMs, error: "Manifest validation failed" };
    }

    return { status: responseMs > SLOW_THRESHOLD_MS ? "slow" : "online", responseMs };
  } catch (err) {
    const responseMs = Math.round(performance.now() - startedAt);
    const message = err instanceof Error ? err.message : String(err);
    const isTimeout = message.toLowerCase().includes("abort");
    return { status: "offline", responseMs, error: isTimeout ? "Timed out" : message };
  } finally {
    clearTimeout(timeout);
  }
}

function isValidManifest(body: string, format: ChannelSource["format"]): boolean {
  if (format === "hls") return body.includes("#EXTM3U");
  if (format === "dash") return body.includes("<MPD") || body.includes("<?xml");
  return body.length > 0;
}

/** Applies a probe result to a source's health object, returning the updated copy. */
export function applyProbeResult(source: ChannelSource, result: ProbeResult): ChannelSource {
  const now = Date.now();
  const wasOnline = result.status === "online" || result.status === "slow";

  const health: ChannelSource["health"] = {
    ...source.health,
    status: result.status,
    lastCheckedAt: now,
    lastOnlineAt: wasOnline ? now : source.health.lastOnlineAt,
    lastFailureAt: wasOnline ? source.health.lastFailureAt : now,
    failureCount: wasOnline ? source.health.failureCount : source.health.failureCount + 1,
    consecutiveFailures: wasOnline ? 0 : source.health.consecutiveFailures + 1,
    avgResponseMs:
      source.health.avgResponseMs === null
        ? result.responseMs
        : Math.round(source.health.avgResponseMs * 0.7 + result.responseMs * 0.3),
    lastError: result.error,
    uptimePercent: rollUptime(source.health.uptimePercent, wasOnline),
    score: 0, // recomputed below once the rest of the object is final
  };
  health.score = computeHealthScore(health);

  return { ...source, health };
}

/** Exponentially-weighted uptime estimate — cheap alternative to storing a full check log per source. */
function rollUptime(previous: number, wasOnline: boolean): number {
  const sample = wasOnline ? 100 : 0;
  return Math.round(previous * 0.95 + sample * 0.05);
}

/**
 * Runs health checks across a page of channels with bounded concurrency,
 * writing results back to Firestore. Designed to be invoked repeatedly by
 * the `/api/monitor/health-check` cron route until the whole catalog has
 * been swept (cursor-based pagination keeps each invocation fast enough
 * for serverless function time limits even at 100,000+ channels).
 */
export async function runHealthCheckPage(opts: {
  cursorAfterId?: string;
  pageSize: number;
  concurrency?: number;
}): Promise<{ checked: number; nextCursor: string | null }> {
  const concurrency = opts.concurrency ?? Number(process.env.STREAM_PROBE_CONCURRENCY ?? 25);

  let query = adminDb.collection("channels").orderBy("id").limit(opts.pageSize);
  if (opts.cursorAfterId) {
    query = query.startAfter(opts.cursorAfterId);
  }
  const snap = await query.get();
  if (snap.empty) return { checked: 0, nextCursor: null };

  const channels = snap.docs.map((d) => d.data() as Channel);
  await mapWithConcurrency(channels, concurrency, async (channel) => {
    const updatedSources = await Promise.all(
      channel.sources.map(async (source) => {
        const result = await probeSource(source);
        return applyProbeResult(source, result);
      })
    );

    const overallHealth = deriveOverallHealth(updatedSources);
    await adminDb.collection("channels").doc(channel.id).update({
      sources: updatedSources,
      overallHealth,
      updatedAt: Date.now(),
    });

    await adminDb.collection("streamHealth").doc(channel.id).set({
      channelId: channel.id,
      status: overallHealth,
      sources: updatedSources.map((s) => ({ id: s.id, priority: s.priority, ...s.health })),
      lastCheckedAt: Date.now(),
    });
  });

  const lastDoc = snap.docs[snap.docs.length - 1]!;
  return { checked: channels.length, nextCursor: (lastDoc.data().id as string) ?? null };
}

function deriveOverallHealth(sources: ChannelSource[]): SourceHealthStatus {
  if (sources.some((s) => s.health.status === "online")) return "online";
  if (sources.some((s) => s.health.status === "slow")) return "slow";
  if (sources.every((s) => s.health.status === "geo_blocked")) return "geo_blocked";
  if (sources.every((s) => s.health.status === "expired")) return "expired";
  if (sources.some((s) => s.health.status === "broken_manifest")) return "broken_manifest";
  return "offline";
}

async function mapWithConcurrency<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const item = items[cursor++]!;
      await fn(item);
    }
  });
  await Promise.all(workers);
}
