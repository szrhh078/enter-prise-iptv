"use client";

import { use } from "react";
import { useCategories } from "@/lib/queries/categories";
import { useChannelsInfinite } from "@/lib/queries/channels";
import { ChannelGrid } from "@/components/channels/channel-grid";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { data: categories } = useCategories();
  const category = categories?.find((c) => c.slug === slug);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useChannelsInfinite({ categoryId: category?.id, status: "enabled" });

  const channels = data?.pages.flatMap((p) => p.channels) ?? [];

  return (
    <div className="max-w-screen-2xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/categories">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold font-[var(--font-display)]">
            {category?.name ?? slug}
          </h1>
          {category && (
            <p className="text-sm text-[var(--color-muted)]">
              {category.channelCount.toLocaleString()} channels
            </p>
          )}
        </div>
      </div>
      <ChannelGrid
        channels={channels}
        isLoading={isLoading || !category}
        isFetchingNextPage={isFetchingNextPage}
        hasNextPage={hasNextPage}
        onLoadMore={fetchNextPage}
      />
    </div>
  );
}
