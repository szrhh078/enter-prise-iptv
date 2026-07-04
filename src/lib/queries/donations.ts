"use client";

import { useQuery } from "@tanstack/react-query";
import { collection, query, where, orderBy, getDocs } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { converter } from "@/lib/utils/firestore-converters";
import type { DonationMethod } from "@/lib/types/donation";

export function useDonationMethods() {
  return useQuery({
    queryKey: ["donation-methods"],
    queryFn: async () => {
      const q = query(
        collection(getDb(), "donationMethods").withConverter(converter<DonationMethod>()),
        where("isActive", "==", true),
        orderBy("order")
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data());
    },
    staleTime: 5 * 60_000,
  });
}
