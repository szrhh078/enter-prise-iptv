import { create } from "zustand";
import type { FavoriteEntry, HistoryEntry } from "@/lib/types/user";

interface FavoritesState {
  favorites: Map<string, FavoriteEntry>;
  history: HistoryEntry[];
  hydrated: boolean;

  hydrate: (favorites: FavoriteEntry[], history: HistoryEntry[]) => void;
  toggleFavorite: (entry: FavoriteEntry) => void;
  togglePin: (channelId: string) => void;
  pushHistory: (entry: HistoryEntry) => void;
  isFavorite: (channelId: string) => boolean;
  isPinned: (channelId: string) => boolean;
}

/**
 * Optimistic local mirror of the Firestore `users/{uid}/favorites` and
 * `users/{uid}/history` subcollections. Writes are fired-and-forget to
 * Firestore by the calling component (see lib/queries/favorites.ts);
 * this store exists so the UI never waits on a network round-trip to
 * reflect a favorite/pin toggle.
 */
export const useFavoritesStore = create<FavoritesState>((set, get) => ({
  favorites: new Map(),
  history: [],
  hydrated: false,

  hydrate: (favorites, history) =>
    set({
      favorites: new Map(favorites.map((f) => [f.channelId, f])),
      history,
      hydrated: true,
    }),

  toggleFavorite: (entry) =>
    set((s) => {
      const next = new Map(s.favorites);
      if (next.has(entry.channelId)) next.delete(entry.channelId);
      else next.set(entry.channelId, entry);
      return { favorites: next };
    }),

  togglePin: (channelId) =>
    set((s) => {
      const next = new Map(s.favorites);
      const existing = next.get(channelId);
      if (existing) next.set(channelId, { ...existing, pinned: !existing.pinned });
      return { favorites: next };
    }),

  pushHistory: (entry) =>
    set((s) => ({ history: [entry, ...s.history.filter((h) => h.channelId !== entry.channelId)].slice(0, 100) })),

  isFavorite: (channelId) => get().favorites.has(channelId),
  isPinned: (channelId) => !!get().favorites.get(channelId)?.pinned,
}));
