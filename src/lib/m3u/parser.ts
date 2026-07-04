/**
 * Parses IPTV-style M3U/M3U8 playlists (#EXTM3U + #EXTINF lines with
 * tvg-id / tvg-logo / group-title attributes), NOT to be confused with
 * HLS media-segment manifests. This runs both server-side (scheduled
 * import) and can run in a Web Worker client-side for "preview before
 * import" UX on very large files.
 */

export interface ParsedM3UEntry {
  name: string;
  logoUrl?: string;
  groupTitle?: string;
  tvgId?: string;
  tvgLanguage?: string;
  tvgCountry?: string;
  url: string;
  rawAttributes: Record<string, string>;
}

export interface ParseResult {
  entries: ParsedM3UEntry[];
  warnings: string[];
}

const EXTINF_ATTR_RE = /([a-zA-Z0-9-]+)="([^"]*)"/g;

export function parseM3U(content: string): ParseResult {
  const lines = content.split(/\r?\n/);
  const entries: ParsedM3UEntry[] = [];
  const warnings: string[] = [];

  if (!lines[0]?.trim().startsWith("#EXTM3U")) {
    warnings.push("File does not start with #EXTM3U — attempting best-effort parse anyway.");
  }

  let pendingAttrs: Record<string, string> | null = null;
  let pendingName = "";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trim();
    if (!line || line.startsWith("#EXTM3U")) continue;

    if (line.startsWith("#EXTINF")) {
      const attrs: Record<string, string> = {};
      let match: RegExpExecArray | null;
      EXTINF_ATTR_RE.lastIndex = 0;
      while ((match = EXTINF_ATTR_RE.exec(line)) !== null) {
        attrs[match[1]!.toLowerCase()] = match[2]!;
      }
      // Channel display name is everything after the last comma on the EXTINF line
      const commaIdx = line.lastIndexOf(",");
      pendingName = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : "Unnamed Channel";
      pendingAttrs = attrs;
      continue;
    }

    if (line.startsWith("#")) continue; // skip other directives (#EXTGRP, #EXTVLCOPT, etc.)

    // Any non-comment, non-empty line after an #EXTINF is the stream URL
    if (pendingAttrs !== null) {
      if (!isLikelyUrl(line)) {
        warnings.push(`Line ${i + 1}: expected a stream URL but got "${line.slice(0, 60)}" — skipped.`);
        pendingAttrs = null;
        continue;
      }
      entries.push({
        name: pendingName || "Unnamed Channel",
        logoUrl: pendingAttrs["tvg-logo"],
        groupTitle: pendingAttrs["group-title"],
        tvgId: pendingAttrs["tvg-id"],
        tvgLanguage: pendingAttrs["tvg-language"],
        tvgCountry: pendingAttrs["tvg-country"],
        url: line,
        rawAttributes: pendingAttrs,
      });
      pendingAttrs = null;
    }
  }

  return { entries, warnings };
}

function isLikelyUrl(value: string): boolean {
  return /^https?:\/\//i.test(value) || /^rtmp:\/\//i.test(value) || /^udp:\/\//i.test(value);
}

export function detectStreamFormat(url: string): "hls" | "dash" | "progressive" | "unknown" {
  const clean = url.split("?")[0]!.toLowerCase();
  if (clean.endsWith(".m3u8")) return "hls";
  if (clean.endsWith(".mpd")) return "dash";
  if (clean.endsWith(".mp4") || clean.endsWith(".ts") || clean.endsWith(".flv")) return "progressive";
  return "unknown";
}
