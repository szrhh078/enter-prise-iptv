import Fuse, { type IFuseOptions } from "fuse.js";
import type { Channel } from "@/lib/types/channel";

export interface SearchableChannel {
  id: string;
  name: string;
  categoryName: string;
  country: string;
  language: string;
}

export const FUSE_OPTIONS: IFuseOptions<SearchableChannel> = {
  keys: [
    { name: "name", weight: 0.5 },
    { name: "categoryName", weight: 0.2 },
    { name: "country", weight: 0.15 },
    { name: "language", weight: 0.15 },
  ],
  threshold: 0.35, // tolerant of typos, e.g. "espn" matching "ESPN HD"
  ignoreLocation: true,
  minMatchCharLength: 2,
};

export function toSearchable(channel: Channel): SearchableChannel {
  return {
    id: channel.id,
    name: channel.name,
    categoryName: channel.categoryName,
    country: channel.country,
    language: channel.language,
  };
}

/**
 * Client-side fuzzy search over the cached channel index (see search-index.ts).
 * Good up to tens of thousands of entries running in a Web Worker; for a
 * 100,000+ catalog with heavy concurrent search traffic, swap this for a
 * hosted engine (Typesense/Meilisearch — see search-index.ts header).
 */
export function buildFuseIndex(channels: SearchableChannel[]) {
  return new Fuse(channels, FUSE_OPTIONS);
}

export function search(fuse: Fuse<SearchableChannel>, query: string, limit = 50) {
  if (!query.trim()) return [];
  return fuse.search(query, { limit }).map((r) => r.item);
}
