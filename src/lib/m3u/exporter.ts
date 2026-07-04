import "server-only";
import type { Channel } from "@/lib/types/channel";

/** Builds a standards-compliant M3U playlist string from a list of channels. */
export function exportToM3U(channels: Channel[]): string {
  const lines = ["#EXTM3U"];

  for (const channel of channels) {
    const primary = channel.sources.find((s) => s.priority === 0) ?? channel.sources[0];
    if (!primary) continue;

    const attrs = [
      channel.epgId ? `tvg-id="${channel.epgId}"` : "",
      channel.logoUrl ? `tvg-logo="${channel.logoUrl}"` : "",
      `tvg-language="${channel.language}"`,
      `tvg-country="${channel.country}"`,
      `group-title="${channel.categoryName}"`,
    ]
      .filter(Boolean)
      .join(" ");

    lines.push(`#EXTINF:-1 ${attrs},${channel.name}`);
    lines.push(primary.url);
  }

  return lines.join("\n");
}
