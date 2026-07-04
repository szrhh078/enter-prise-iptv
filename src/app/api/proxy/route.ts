/**
 * /api/proxy — Edge-compatible HLS/DASH stream proxy
 *
 * Browsers block cross-origin requests to most IPTV stream servers because
 * those servers don't send CORS headers. This proxy fetches the manifest or
 * segment server-side and re-serves it with the correct headers so any player
 * engine (HLS.js, Shaka, Video.js, native) can consume the stream without
 * restrictions.
 *
 * Usage:  GET /api/proxy?url=https%3A%2F%2Fstream.example.com%2Flive.m3u8
 *         GET /api/proxy?url=...&rewrite=1   ← also rewrites URLs inside M3U8 manifests
 *
 * Security: only proxy http/https; block private IP ranges to prevent SSRF.
 */
export const runtime = "edge";

const TIMEOUT_MS = 10_000;
const ALLOW_ORIGIN = "*"; // IPTV streams are consumed by our own player; open is correct here.

/** Reject obvious SSRF targets: loopback, RFC-1918, link-local, etc. */
function isSafeUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h === "127.0.0.1" || h === "::1") return false;
    if (/^10\./.test(h)) return false;
    if (/^192\.168\./.test(h)) return false;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return false;
    if (/^169\.254\./.test(h)) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Rewrites absolute and relative segment/chunk URLs inside an HLS manifest
 * so the player fetches them through the same proxy, preserving CORS safety
 * end-to-end.
 */
function rewriteM3U8(text: string, originUrl: string, proxyBase: string): string {
  const base = new URL(originUrl);
  return text.replace(/^(?!#)(.+)$/gm, (line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return line;
    try {
      const absolute = new URL(trimmed, base).href;
      return `${proxyBase}?url=${encodeURIComponent(absolute)}&rewrite=1`;
    } catch {
      return line;
    }
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get("url");
  const doRewrite = searchParams.get("rewrite") === "1";
  const proxyBase = new URL(request.url).origin + "/api/proxy";

  if (!targetUrl) {
    return new Response("Missing ?url parameter", { status: 400 });
  }

  const decoded = decodeURIComponent(targetUrl);
  if (!isSafeUrl(decoded)) {
    return new Response("Invalid or disallowed URL", { status: 400 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    // Forward only safe headers; strip cookies/auth the origin shouldn't see.
    const upstreamHeaders: HeadersInit = {
      "User-Agent": "Mozilla/5.0 (compatible; IPTVEnterprise/1.0)",
      Accept: "*/*",
      "Accept-Encoding": "gzip, deflate, br",
    };
    // Forward Range if the player is doing byte-range requests (DASH segments)
    const range = request.headers.get("Range");
    if (range) (upstreamHeaders as Record<string, string>)["Range"] = range;

    const upstream = await fetch(decoded, {
      headers: upstreamHeaders,
      signal: controller.signal,
      redirect: "follow",
    });

    clearTimeout(timeout);

    const contentType = upstream.headers.get("content-type") ?? "application/octet-stream";
    const isManifest =
      contentType.includes("mpegurl") ||
      contentType.includes("x-mpegURL") ||
      decoded.endsWith(".m3u8") ||
      decoded.endsWith(".m3u");

    const responseHeaders: Record<string, string> = {
      "Access-Control-Allow-Origin": ALLOW_ORIGIN,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Range, Origin, Accept",
      "Access-Control-Expose-Headers": "Content-Length, Content-Range",
      "Content-Type": contentType,
      "Cache-Control": isManifest ? "no-store, max-age=0" : "public, max-age=3600",
      "X-Proxy-Source": "iptv-enterprise",
    };

    // Forward Content-Length/Range for segment requests
    for (const h of ["content-length", "content-range", "accept-ranges"]) {
      const v = upstream.headers.get(h);
      if (v) responseHeaders[h] = v;
    }

    if (!upstream.ok) {
      return new Response(null, { status: upstream.status, headers: responseHeaders });
    }

    if (isManifest && doRewrite) {
      const text = await upstream.text();
      const rewritten = rewriteM3U8(text, decoded, proxyBase);
      return new Response(rewritten, { status: 200, headers: responseHeaders });
    }

    // Stream the body through unchanged (efficient for large segments)
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch (err) {
    clearTimeout(timeout);
    const msg = err instanceof Error && err.name === "AbortError" ? "Upstream timed out" : "Proxy error";
    return new Response(msg, { status: 502, headers: { "Access-Control-Allow-Origin": ALLOW_ORIGIN } });
  }
}

// Handle CORS preflight from players
export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": ALLOW_ORIGIN,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Range, Origin, Accept",
      "Access-Control-Max-Age": "86400",
    },
  });
}
