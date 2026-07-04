"use client";

import { useMemo } from "react";
import { VirtuosoGrid } from "react-virtuoso";
import type { Channel } from "@/lib/types/channel";
import { ChannelCard } from "./channel-card";
import { Skeleton } from "@/components/ui/skeleton";

interface ChannelGridProps {
  channels: Channel[];
  isLoading?: boolean;
  isFetchingNextPage?: boolean;
  hasNextPage?: boolean;
  onLoadMore?: () => void;
  uid?: string | null;
}

function SkeletonCard() {
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
      <Skeleton className="h-12 w-12 shrink-0 rounded-md" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3 w-3/4 rounded" />
        <Skeleton className="h-3 w-1/2 rounded" />
      </div>
    </div>
  );
}

export function ChannelGrid({
  channels,
  isLoading,
  isFetchingNextPage,
  hasNextPage,
  onLoadMore,
  uid,
}: ChannelGridProps) {
  /**
   * Virtuoso renders only the visible viewport rows, keeping 100,000+
   * channel lists butter-smooth. The grid container CSS is handled by
   * Virtuoso's `gridComponents` override so it integrates with Tailwind.
   */
  const totalCount = isLoading ? 30 : channels.length;

  const items = useMemo(() => {
    if (isLoading) return Array.from({ length: 30 }, (_, i) => ({ id: `skeleton-${i}`, loading: true }));
    return channels.map((c) => ({ id: c.id, loading: false, channel: c }));
  }, [channels, isLoading]);

  if (!isLoading && channels.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-[var(--color-muted)]">
        <p className="text-lg font-medium">No channels found</p>
        <p className="text-sm mt-1">Try a different category or search term</p>
      </div>
    );
  }

  return (
    <VirtuosoGrid
      style={{ height: "calc(100vh - 200px)" }}
      totalCount={totalCount}
      overscan={200}
      endReached={() => {
        if (hasNextPage && !isFetchingNextPage) onLoadMore?.();
      }}
      components={{
        List: (props) => (
          <div
            {...props}
            className="grid gap-3"
            style={{
              gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
            }}
          />
        ),
        Footer: () =>
          isFetchingNextPage ? (
            <div className="grid gap-3 mt-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
              {Array.from({ length: 6 }, (_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : null,
      }}
      itemContent={(index) => {
        const item = items[index];
        if (!item || item.loading) return <SkeletonCard />;
        return <ChannelCard channel={item.channel!} uid={uid} />;
      }}
    />
  );
}
