"use client";

import { use } from "react";
import { useChannel } from "@/lib/queries/channels";
import { VideoPlayer } from "@/components/player/video-player";
import { ChannelCard } from "@/components/channels/channel-card";
import { useMostWatchedChannels } from "@/lib/queries/channels";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AdBanner } from "@/components/layout/ad-banner";
import { Heart, Share2, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HEALTH_STATUS_LABELS, HEALTH_STATUS_COLOR } from "@/lib/utils/constants";
import { toast } from "sonner";

export default function WatchPage({ params }: { params: Promise<{ channelId: string }> }) {
  const { channelId } = use(params);
  const { data: channel, isLoading } = useChannel(channelId);
  const { data: related } = useMostWatchedChannels(12);

  if (isLoading) {
    return (
      <div className="max-w-screen-xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        <div className="space-y-4">
          <Skeleton className="w-full rounded-xl" style={{ aspectRatio: "16/9" }} />
          <Skeleton className="h-6 w-2/3 rounded" />
          <Skeleton className="h-4 w-1/3 rounded" />
        </div>
      </div>
    );
  }

  if (!channel) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-[var(--color-muted)]">Channel not found.</p>
      </div>
    );
  }

  const healthColor = HEALTH_STATUS_COLOR[channel.overallHealth] ?? "var(--color-muted)";

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success("Link copied to clipboard");
  };

  return (
    <div className="max-w-screen-xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
      {/* Left: player + meta */}
      <div className="space-y-4">
        <VideoPlayer channel={channel} className="w-full rounded-xl overflow-hidden" />

        {/* Channel meta */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold font-[var(--font-display)]">{channel.name}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <Badge variant="muted">{channel.categoryName}</Badge>
              {channel.country !== "UN" && (
                <Badge variant="muted" className="font-mono">{channel.country}</Badge>
              )}
              <span
                className="inline-flex items-center gap-1.5 text-xs"
                style={{ color: healthColor }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: healthColor }} />
                {HEALTH_STATUS_LABELS[channel.overallHealth]}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" size="icon" onClick={handleShare}>
              <Share2 className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm">
              <Heart className="h-4 w-4 mr-1" />
              Save
            </Button>
          </div>
        </div>

        {/* Sources info */}
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <h3 className="text-sm font-medium mb-3">Stream Sources</h3>
          <div className="grid gap-2">
            {channel.sources.map((src, idx) => (
              <div key={src.id} className="flex items-center gap-3 text-sm">
                <span className="font-mono text-xs text-[var(--color-muted)] w-16 shrink-0">
                  {idx === 0 ? "Primary" : `Backup ${idx}`}
                </span>
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ background: HEALTH_STATUS_COLOR[src.health.status] ?? "var(--color-muted)" }}
                />
                <span className="truncate text-[var(--color-muted)] font-mono text-xs">{src.url}</span>
                <span className="shrink-0 text-[var(--color-muted)] text-xs">{src.health.score}/100</span>
              </div>
            ))}
          </div>
        </div>

        <AdBanner type="sidebar_banner" className="w-full rounded-xl overflow-hidden" />
      </div>

      {/* Right: related channels */}
      <aside className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--color-muted)] uppercase tracking-wider">
          More Channels
        </h2>
        <div className="space-y-2">
          {(related ?? [])
            .filter((r) => r.id !== channel.id)
            .slice(0, 10)
            .map((r) => (
              <ChannelCard key={r.id} channel={r} />
            ))}
        </div>
      </aside>
    </div>
  );
}
