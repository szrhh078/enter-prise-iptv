"use client";

import { useQuery } from "@tanstack/react-query";
import { collection, query, orderBy, getDocs } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { converter } from "@/lib/utils/firestore-converters";
import type { Category } from "@/lib/types/channel";

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const q = query(collection(getDb(), "categories").withConverter(converter<Category>()), orderBy("order"));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data());
    },
    staleTime: 5 * 60_000,
  });
}
