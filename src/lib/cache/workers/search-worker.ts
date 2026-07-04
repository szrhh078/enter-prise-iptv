/// <reference lib="webworker" />
import Fuse from "fuse.js";
import { FUSE_OPTIONS, type SearchableChannel } from "@/lib/search/fuzzy-search";

/**
 * Runs Fuse.js fuzzy search off the main thread so typing in the search box
 * never jitters channel-grid scroll performance, even with a large cached
 * catalog held in memory here.
 */
let cachedFuse: Fuse<SearchableChannel> | null = null;
let cachedDatasetSize = 0;

self.onmessage = (evt: MessageEvent) => {
  const { type, query, filters, dataset } = evt.data as {
    type: string;
    query: string;
    filters?: { categoryId?: string; country?: string; language?: string };
    dataset: SearchableChannel[];
  };

  if (type !== "search") return;

  if (!cachedFuse || cachedDatasetSize !== dataset.length) {
    cachedFuse = new Fuse(dataset, FUSE_OPTIONS);
    cachedDatasetSize = dataset.length;
  }

  let results = query.trim() ? cachedFuse.search(query, { limit: 100 }).map((r) => r.item) : dataset.slice(0, 100);

  if (filters?.country) results = results.filter((r) => r.country === filters.country);
  if (filters?.language) results = results.filter((r) => r.language === filters.language);

  (self as unknown as Worker).postMessage({ type: "search-result", results });
};
