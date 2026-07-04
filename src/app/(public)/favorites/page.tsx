"use client";

import { useFavoritesStore } from "@/lib/stores/favorites-store";
import { useChannelsInfinite } from "@/lib/queries/channels";
import { ChannelCard } from "@/components/channels/channel-card";
import { Heart } from "lucide-react";

export default function FavoritesPage() {
  const { favorites } = useFavoritesStore();
  const { data } = useChannelsInfinite({ status: "enabled" });
  const allChannels = data?.pages.flatMap((p) => p.channels) ?? [];

  const pinned = [...favorites.values()].filter((f) => f.pinned).sort((a, b) => (a.pinnedOrder ?? 0) - (b.pinnedOrder ?? 0));
  const regular = [...favorites.values()].filter((f) => !f.pinned).sort((a, b) => b.addedAt - a.addedAt);

  const getChannel = (id: string) => allChannels.find((c) => c.id === id);

  if (favorites.size === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-3 text-[var(--color-muted)]">
        <Heart className="h-12 w-12 opacity-30" />
        <p className="text-lg font-medium">No favorites yet</p>
        <p className="text-sm">Hover a channel card and click the heart to save it here</p>
      </div>
    );
  }

  return (
    <div className="max-w-screen-xl mx-auto px-4 py-8 space-y-8">
      <h1 className="text-2xl font-bold font-[var(--font-display)]">Favorites</h1>
      {pinned.length > 0 && (
        <section>
          <h2 className="text-xs font-semibold text-[var(--color-muted)] uppercase tracking-wider mb-3">Pinned</h2>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
            {pinned.map((f) => {
              const ch = getChannel(f.channelId);
              return ch ? <ChannelCard key={ch.id} channel={ch} /> : null;
            })}
          </div>
        </section>
      )}
      <section>
        <h2 className="text-xs font-semibold text-[var(--color-muted)] uppercase tracking-wider mb-3">Saved</h2>
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
          {regular.map((f) => {
            const ch = getChannel(f.channelId);
            return ch ? <ChannelCard key={ch.id} channel={ch} /> : null;
          })}
        </div>
      </section>
    </div>
  );
}
