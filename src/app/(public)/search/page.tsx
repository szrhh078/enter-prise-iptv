"use client";

import { useState } from "react";
import { useChannelsInfinite } from "@/lib/queries/channels";
import { SearchBar } from "@/components/search/search-bar";
import { ChannelCard } from "@/components/channels/channel-card";
import type { SearchableChannel } from "@/lib/search/fuzzy-search";

export default function SearchPage() {
  const [results, setResults] = useState<SearchableChannel[]>([]);
  const [query, setQuery] = useState("");

  const { data } = useChannelsInfinite({ status: "enabled" });
  const allChannels = data?.pages.flatMap((p) => p.channels) ?? [];

  const handleSearch = (r: SearchableChannel[], q: string) => {
    setResults(r);
    setQuery(q);
  };

  const matchedChannels = results
    .map((r) => allChannels.find((c) => c.id === r.id))
    .filter(Boolean);

  return (
    <div className="max-w-screen-xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold font-[var(--font-display)]">Search</h1>
      <SearchBar onResults={handleSearch} className="max-w-xl" />
      {query && (
        <p className="text-sm text-[var(--color-muted)]">
          {matchedChannels.length} result{matchedChannels.length !== 1 ? "s" : ""} for "{query}"
        </p>
      )}
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
        {matchedChannels.map((ch) => ch && <ChannelCard key={ch.id} channel={ch} />)}
      </div>
    </div>
  );
}
