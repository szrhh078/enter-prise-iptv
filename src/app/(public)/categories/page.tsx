"use client";

import { useCategories } from "@/lib/queries/categories";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { Tv2 } from "lucide-react";

export default function CategoriesPage() {
  const { data: categories, isLoading } = useCategories();

  return (
    <div className="max-w-screen-xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold font-[var(--font-display)]">All Categories</h1>
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {isLoading &&
          Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        {categories?.map((cat, i) => (
          <motion.div
            key={cat.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
          >
            <Link
              href={`/category/${cat.slug}`}
              className="flex items-center gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 hover:border-[var(--color-signal)] transition-colors group"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--color-signal-dim)] group-hover:bg-[var(--color-signal)] transition-colors">
                <Tv2 className="h-6 w-6 text-[var(--color-signal)] group-hover:text-[#06231f] transition-colors" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold truncate">{cat.name}</p>
                <p className="text-xs text-[var(--color-muted)]">
                  {cat.channelCount.toLocaleString()} channels
                </p>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
