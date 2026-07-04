"use client";

/**
 * Wraps a stream URL through the /api/proxy endpoint.
 * Called at play-time by the FailoverManager so every source
 * benefits from CORS-safe delivery without any player-engine changes.
 *
 * Set NEXT_PUBLIC_USE_PROXY=true in .env.local to enable globally,
 * or pass forceProxy=true per-channel (useful for channels known to
 * have strict CORS policies).
 */

const USE_PROXY = process.env.NEXT_PUBLIC_USE_PROXY === "true";

export function proxyUrl(rawUrl: string, rewriteManifest = true): string {
  if (!USE_PROXY || !rawUrl) return rawUrl;
  const base = typeof window !== "undefined" ? window.location.origin : "";
  const params = new URLSearchParams({ url: rawUrl });
  if (rewriteManifest) params.set("rewrite", "1");
  return `${base}/api/proxy?${params.toString()}`;
}

/** Returns the proxied URL only for HLS/DASH manifests; segments are rewritten inside the manifest. */
export function proxyIfNeeded(url: string, format: string, forceProxy?: boolean): string {
  const shouldProxy = forceProxy ?? USE_PROXY;
  if (!shouldProxy) return url;
  const needsRewrite = format === "hls" || format === "dash" || format === "unknown";
  return proxyUrl(url, needsRewrite);
}
