"use client";

import { openDB, type IDBPDatabase } from "idb";
import type { SearchableChannel } from "@/lib/search/fuzzy-search";

/**
 * Offline cache for: channel database (search index), logos (via the
 * service worker's runtime cache, not here), and site settings/preferences.
 * This is what makes the catalog browsable instantly on repeat visits and
 * read-only-functional with no network at all.
 */
const DB_NAME = "iptv-offline-cache";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("channelIndex")) {
          db.createObjectStore("channelIndex", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings");
        }
      },
    });
  }
  return dbPromise;
}

export async function setCachedChannelIndex(channels: SearchableChannel[]) {
  const db = await getDb();
  const tx = db.transaction("channelIndex", "readwrite");
  await tx.store.clear();
  for (const channel of channels) await tx.store.put(channel);
  await tx.done;
  await setSetting("channelIndexSyncedAt", Date.now());
}

export async function getCachedChannelIndex(): Promise<SearchableChannel[]> {
  const db = await getDb();
  return db.getAll("channelIndex");
}

export async function setSetting(key: string, value: unknown) {
  const db = await getDb();
  await db.put("settings", value, key);
}

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const db = await getDb();
  return db.get("settings", key);
}
