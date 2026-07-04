"use client";

import { useEffect } from "react";
import { collection, doc, setDoc, deleteDoc, onSnapshot } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { useFavoritesStore } from "@/lib/stores/favorites-store";
import type { FavoriteEntry, HistoryEntry } from "@/lib/types/user";

/** Subscribes to a signed-in user's favorites/history and mirrors them into the Zustand store. */
export function useFavoritesSync(uid: string | null) {
  const hydrate = useFavoritesStore((s) => s.hydrate);

  useEffect(() => {
    if (!uid) return;
    const unsubFav = onSnapshot(collection(getDb(), "users", uid, "favorites"), (snap) => {
      const favorites = snap.docs.map((d) => d.data() as FavoriteEntry);
      hydrate(favorites, useFavoritesStore.getState().history);
    });
    const unsubHist = onSnapshot(collection(getDb(), "users", uid, "history"), (snap) => {
      const history = snap.docs.map((d) => d.data() as HistoryEntry);
      hydrate([...useFavoritesStore.getState().favorites.values()], history);
    });
    return () => {
      unsubFav();
      unsubHist();
    };
  }, [uid, hydrate]);
}

export async function setFavorite(uid: string, entry: FavoriteEntry, isFavorite: boolean) {
  const ref = doc(getDb(), "users", uid, "favorites", entry.channelId);
  if (isFavorite) await setDoc(ref, entry);
  else await deleteDoc(ref);
}

export async function recordHistory(uid: string, entry: HistoryEntry) {
  const ref = doc(getDb(), "users", uid, "history", entry.id);
  await setDoc(ref, entry);
}
