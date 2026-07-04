"use client";

import Link from "next/link";
import Image from "next/image";
import { Heart, Pin } from "lucide-react";
import { motion } from "framer-motion";
import type { Channel } from "@/lib/types/channel";
import { useFavoritesStore } from "@/lib/stores/favorites-store";
import { setFavorite } from "@/lib/queries/favorites";
import { trackFavorite } from "@/lib/analytics/events";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { HEALTH_STATUS_COLOR } from "@/lib/utils/constants";

interface ChannelCardProps {
  channel: Channel;
  uid?: string | null;
  style?: React.CSSProperties;
}

export function ChannelCard({ channel, uid, style }: ChannelCardProps) {
  const { isFavorite, isPinned, toggleFavorite } = useFavoritesStore();
  const favorited = isFavorite(channel.id);
  const pinned = isPinned(channel.id);

  const handleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    const entry = {
      channelId: channel.id,
      channelName: channel.name,
      channelLogoUrl: channel.logoUrl,
      pinned: false,
      addedAt: Date.now(),
    };
    toggleFavorite(entry);
    // Track favorite toggle in Firebase Analytics
    trackFavorite({
      channelId: channel.id,
      channelName: channel.name,
      action: favorited ? "remove" : "add",
    });
    if (uid) setFavorite(uid, entry, !favorited).catch(console.error);
  };

  const healthColor = HEALTH_STATUS_COLOR[channel.overallHealth] ?? "var(--color-muted)";

  return (
    <motion.div
      style={style}
      whileHover={{ scale: 1.02 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
    >
      <Link
        href={`/watch/${channel.id}`}
        prefetch={false}
        className="group flex items-center gap-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 hover:border-[var(--color-signal)] transition-colors"
      >
        {/* Logo */}
        <div className="relative shrink-0 h-12 w-12 rounded-md overflow-hidden bg-[var(--color-surface-2)] flex items-center justify-center">
          {channel.logoUrl ? (
            <Image
              src={channel.logoUrl}
              alt={channel.name}
              width={48}
              height={48}
              className="h-full w-full object-contain"
              loading="lazy"
            />
          ) : (
            <span className="text-lg font-bold text-[var(--color-muted)]">
              {channel.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <span
            className="absolute bottom-0.5 right-0.5 h-2 w-2 rounded-full border border-[var(--color-surface)]"
            style={{ background: healthColor }}
            title={channel.overallHealth}
          />
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="truncate text-sm font-medium">{channel.name}</p>
          <p className="truncate text-xs text-[var(--color-muted)]">{channel.categoryName}</p>
          {channel.channelNumber && (
            <p className="text-xs font-mono text-[var(--color-muted)]">CH {channel.channelNumber}</p>
          )}
        </div>

        {/* Badges + favorite */}
        <div className="flex items-center gap-1 ml-auto">
          {pinned && <Pin className="h-3 w-3 text-[var(--color-signal)]" />}
          {channel.country && channel.country !== "UN" && (
            <Badge variant="muted" className="font-mono text-[10px] px-1.5 py-0">
              {channel.country}
            </Badge>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 opacity-0 group-hover:opacity-100"
            onClick={handleFavorite}
            title={favorited ? "Remove favorite" : "Add to favorites"}
          >
            <Heart
              className={cn(
                "h-4 w-4",
                favorited
                  ? "fill-[var(--color-signal)] text-[var(--color-signal)]"
                  : "text-[var(--color-muted)]"
              )}
            />
          </Button>
        </div>
      </Link>
    </motion.div>
  );
}
