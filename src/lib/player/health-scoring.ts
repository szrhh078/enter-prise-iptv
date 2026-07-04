import type { ChannelSource, SourceHealthStatus } from "@/lib/types/channel";

/**
 * A source's health score (0-100) blends:
 *  - rolling uptime % (40%)
 *  - inverse of consecutive failures (30%)
 *  - response latency (20%)
 *  - recency of last successful check (10%)
 * Used to rank backup sources so failover always tries the *healthiest*
 * backup next, not just the next one in priority order, unless the admin
 * has pinned a strict priority order (see `respectAdminPriority`).
 */
export function computeHealthScore(health: ChannelSource["health"]): number {
  const uptimeComponent = (health.uptimePercent ?? 0) * 0.4;

  const failurePenalty = Math.min(health.consecutiveFailures * 15, 100);
  const failureComponent = (100 - failurePenalty) * 0.3;

  const latency = health.avgResponseMs ?? 2000;
  const latencyScore = Math.max(0, 100 - latency / 50); // 0ms->100, 5000ms->0
  const latencyComponent = latencyScore * 0.2;

  const recencyMs = health.lastCheckedAt ? Date.now() - health.lastCheckedAt : Infinity;
  const recencyScore = recencyMs < 5 * 60_000 ? 100 : recencyMs < 30 * 60_000 ? 60 : 20;
  const recencyComponent = recencyScore * 0.1;

  const score = uptimeComponent + failureComponent + latencyComponent + recencyComponent;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function deriveStatus(health: ChannelSource["health"]): SourceHealthStatus {
  if (health.consecutiveFailures >= 5) return "offline";
  if (health.score < 40) return "slow";
  if (health.score === 0 && health.lastOnlineAt === null) return "unknown";
  return "online";
}

/** Sorts sources for failover: healthiest first, ties broken by admin priority. */
export function rankSourcesForFailover(sources: ChannelSource[]): ChannelSource[] {
  return [...sources].sort((a, b) => {
    const scoreDiff = computeHealthScore(b.health) - computeHealthScore(a.health);
    if (Math.abs(scoreDiff) > 10) return scoreDiff; // meaningfully healthier wins
    return a.priority - b.priority; // otherwise respect admin-assigned order
  });
}

export function initialHealth(): ChannelSource["health"] {
  return {
    status: "unknown",
    score: 50,
    uptimePercent: 100,
    lastOnlineAt: null,
    lastFailureAt: null,
    failureCount: 0,
    consecutiveFailures: 0,
    avgResponseMs: null,
    lastCheckedAt: null,
  };
}
