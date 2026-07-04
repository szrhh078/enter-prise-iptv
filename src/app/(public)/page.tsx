"use client";

import { useState } from "react";
import { useChannelsInfinite } from "@/lib/queries/channels";
import { useCategories } from "@/lib/queries/categories";
import { useMostWatchedChannels } from "@/lib/queries/channels";
import { ChannelGrid } from "@/components/channels/channel-grid";
import { SearchBar } from "@/components/search/search-bar";
import { Badge } from "@/components/ui/badge";
import { AdBanner } from "@/components/layout/ad-banner";
import { ChannelCard } from "@/components/channels/channel-card";
import type { SearchableChannel } from "@/lib/search/fuzzy-search";
import { motion } from "framer-motion";

export default function HomePage() {
  const [activeCategoryId, setActiveCategoryId] = useState<string | undefined>();
  const [searchResults, setSearchResults] = useState<SearchableChannel[] | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: categories } = useCategories();
  const { data: mostWatched } = useMostWatchedChannels(10);
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useChannelsInfinite({ categoryId: activeCategoryId, status: "enabled" });

  const channels = data?.pages.flatMap((p) => p.channels) ?? [];

  const handleSearch = (results: SearchableChannel[], query: string) => {
    setSearchResults(query ? results : null);
    setSearchQuery(query);
  };

  return (
    <div className="max-w-screen-2xl mx-auto px-4 py-6 space-y-8">
      {/* Hero */}
      <AdBanner type="homepage_hero" className="w-full rounded-xl overflow-hidden" />

      {/* Search */}
      <div className="max-w-xl">
        <SearchBar onResults={handleSearch} />
      </div>

      {/* Most watched — only shown on the unfiltered home feed */}
      {!activeCategoryId && !searchQuery && (mostWatched?.length ?? 0) > 0 && (
        <section>
          <h2 className="text-base font-semibold mb-3 text-[var(--color-muted)] uppercase tracking-wider text-xs">
            Most Watched
          </h2>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
            {mostWatched!.map((ch) => (
              <ChannelCard key={ch.id} channel={ch} />
            ))}
          </div>
        </section>
      )}

      {/* Category filter pills */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setActiveCategoryId(undefined)}
          className={`px-3 py-1 rounded-full text-sm transition-colors ${
            !activeCategoryId
              ? "bg-[var(--color-signal)] text-[#06231f] font-medium"
              : "bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:text-[var(--color-text)]"
          }`}
        >
          All
        </button>
        {categories?.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategoryId(cat.id)}
            className={`px-3 py-1 rounded-full text-sm transition-colors ${
              activeCategoryId === cat.id
                ? "bg-[var(--color-signal)] text-[#06231f] font-medium"
                : "bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {cat.name}
            <span className="ml-1 text-xs opacity-60">{cat.channelCount}</span>
          </button>
        ))}
      </div>

      {/* Search results */}
      {searchResults !== null ? (
        <section>
          <p className="text-sm text-[var(--color-muted)] mb-3">
            {searchResults.length} result{searchResults.length !== 1 ? "s" : ""} for "{searchQuery}"
          </p>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
            {searchResults.map((r) => {
              const channel = channels.find((c) => c.id === r.id);
              if (!channel) return null;
              return <ChannelCard key={channel.id} channel={channel} />;
            })}
          </div>
        </section>
      ) : (
        <ChannelGrid
          channels={channels}
          isLoading={isLoading}
          isFetchingNextPage={isFetchingNextPage}
          hasNextPage={hasNextPage}
          onLoadMore={fetchNextPage}
        />
      )}
    </div>
  );
}
