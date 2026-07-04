"use client";

import { useQuery } from "@tanstack/react-query";
import { collection, query, where, getDocs } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { converter } from "@/lib/utils/firestore-converters";
import type { Headline } from "@/lib/types/headline";

/** Sitewide ticker feed — polled rather than realtime-subscribed to keep reads cheap at scale. */
export function useActiveHeadlines() {
  return useQuery({
    queryKey: ["headlines", "active"],
    queryFn: async () => {
      const q = query(
        collection(getDb(), "headlines").withConverter(converter<Headline>()),
        where("isActive", "==", true)
      );
      const snap = await getDocs(q);
      const now = Date.now();
      return snap.docs
        .map((d) => d.data())
        .filter((h) => h.schedule.startDate <= now && (!h.schedule.endDate || h.schedule.endDate >= now))
        .sort((a, b) => b.priority - a.priority);
    },
    refetchInterval: 60_000,
  });
}
