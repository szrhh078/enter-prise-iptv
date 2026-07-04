"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  collection,
  query,
  orderBy,
  limit,
  startAfter,
  where,
  getDocs,
  doc,
  getDoc,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { converter } from "@/lib/utils/firestore-converters";
import { CHANNEL_PAGE_SIZE } from "@/lib/utils/constants";
import type { Channel } from "@/lib/types/channel";

const channelsCol = () => collection(getDb(), "channels").withConverter(converter<Channel>());

/**
 * Infinite, cursor-paginated channel feed — this is what backs the
 * Virtuoso-rendered grid on the homepage/category pages. Cursor pagination
 * (not offset) keeps queries cheap at 100,000+ documents.
 */
export function useChannelsInfinite(filters: { categoryId?: string; country?: string; status?: "enabled" }) {
  return useInfiniteQuery({
    queryKey: ["channels", filters],
    queryFn: async ({ pageParam }: { pageParam: QueryDocumentSnapshot<Channel> | null }) => {
      const constraints = [orderBy("name"), limit(CHANNEL_PAGE_SIZE)];
      if (filters.categoryId) constraints.unshift(where("categoryId", "==", filters.categoryId));
      if (filters.country) constraints.unshift(where("country", "==", filters.country));
      if (filters.status) constraints.unshift(where("status", "==", filters.status));

      const q = pageParam
        ? query(channelsCol(), ...constraints, startAfter(pageParam))
        : query(channelsCol(), ...constraints);

      const snap = await getDocs(q);
      return {
        channels: snap.docs.map((d) => d.data()),
        lastDoc: snap.docs[snap.docs.length - 1] ?? null,
      };
    },
    initialPageParam: null as QueryDocumentSnapshot<Channel> | null,
    getNextPageParam: (lastPage) =>
      lastPage.channels.length === CHANNEL_PAGE_SIZE ? lastPage.lastDoc : undefined,
    staleTime: 60_000,
  });
}

export function useChannel(channelId: string | null) {
  return useQuery({
    queryKey: ["channel", channelId],
    queryFn: async () => {
      if (!channelId) return null;
      const snap = await getDoc(doc(channelsCol(), channelId));
      return snap.exists() ? snap.data() : null;
    },
    enabled: !!channelId,
    staleTime: 30_000,
  });
}

export function useMostWatchedChannels(take = 20) {
  return useQuery({
    queryKey: ["channels", "most-watched", take],
    queryFn: async () => {
      const q = query(channelsCol(), orderBy("viewCount7d", "desc"), limit(take));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data());
    },
    staleTime: 5 * 60_000,
  });
}
