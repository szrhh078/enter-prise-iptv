"use client";

/**
 * Search index strategy
 * ----------------------
 * Default (works out of the box, no extra infra): cache the channel
 * catalog in IndexedDB, build a Fuse.js index in a Web Worker, and run
 * fuzzy search fully client-side. This comfortably handles tens of
 * thousands of channels with sub-100ms search latency.
 *
 * At 100,000+ channels with many concurrent users, swap this module's
 * `search()` call for a request to a hosted search engine (Typesense or
 * Meilisearch — both have generous self-host options and sub-50ms search
 * at millions of docs). The TYPESENSE_HOST / MEILISEARCH_HOST env vars are
 * already scaffolded in .env.example; wire them into an
 * `/api/search` route handler and point this module's `searchChannels()`
 * at that endpoint instead of the worker when present.
 */
import { getCachedChannelIndex } from "@/lib/cache/indexeddb";
import type { SearchableChannel } from "./fuzzy-search";

let worker: Worker | null = null;

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("../cache/workers/search-worker.ts", import.meta.url));
  }
  return worker;
}

export async function searchChannels(query: string, filters?: {
  categoryId?: string;
  country?: string;
  language?: string;
}): Promise<SearchableChannel[]> {
  const cached = await getCachedChannelIndex();
  if (!cached.length) return [];

  return new Promise((resolve) => {
    const w = getWorker();
    const handle = (evt: MessageEvent) => {
      if (evt.data?.type === "search-result") {
        w.removeEventListener("message", handle);
        resolve(evt.data.results);
      }
    };
    w.addEventListener("message", handle);
    w.postMessage({ type: "search", query, filters, dataset: cached });
  });
}
