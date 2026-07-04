/**
 * Parses the JSON channel format used in the project repo alongside M3U.
 * Each JSON file is an array of channel objects like:
 *   [{ "name": "...", "logo": "...", "url": "...", "group": "...", "country": "...", "language": "..." }]
 */

export interface JSONChannelEntry {
  name: string;
  url: string;
  logo?: string;
  group?: string;
  category?: string;
  country?: string;
  language?: string;
  tvgId?: string;
}

export function parseJSONPlaylist(raw: string): JSONChannelEntry[] {
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error("JSON playlist must be an array");
  }
  return (parsed as Record<string, unknown>[]).map((item) => ({
    name: String(item.name ?? item.title ?? "Unnamed Channel"),
    url: String(item.url ?? item.stream ?? item.streamUrl ?? ""),
    logo: item.logo ? String(item.logo) : undefined,
    group: item.group ? String(item.group) : item.category ? String(item.category) : undefined,
    country: item.country ? String(item.country) : undefined,
    language: item.language ? String(item.language) : undefined,
    tvgId: item.tvgId ? String(item.tvgId) : undefined,
  })).filter((e) => e.url.startsWith("http"));
}
