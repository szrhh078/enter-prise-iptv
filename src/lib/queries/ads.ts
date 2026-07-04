"use client";

import { useQuery } from "@tanstack/react-query";
import { collection, query, where, getDocs } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { converter } from "@/lib/utils/firestore-converters";
import type { Advertisement, AdType } from "@/lib/types/ads";

/** Fetches active ads for a slot and filters by device/country/schedule client-side (small dataset). */
export function useActiveAds(type: AdType, country?: string, device?: "mobile" | "tablet" | "desktop") {
  return useQuery({
    queryKey: ["ads", type],
    queryFn: async () => {
      const q = query(
        collection(getDb(), "ads").withConverter(converter<Advertisement>()),
        where("type", "==", type),
        where("isActive", "==", true)
      );
      const snap = await getDocs(q);
      const now = Date.now();
      return snap.docs
        .map((d) => d.data())
        .filter((ad) => ad.schedule.startDate <= now && (!ad.schedule.endDate || ad.schedule.endDate >= now))
        .filter((ad) => !country || ad.targeting.countries.length === 0 || ad.targeting.countries.includes(country))
        .filter((ad) => !device || ad.targeting.devices.length === 0 || ad.targeting.devices.includes(device))
        .sort((a, b) => b.priority - a.priority);
    },
    staleTime: 60_000,
  });
}
