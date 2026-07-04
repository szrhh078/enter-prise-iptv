"use client";
import type { Channel, ChannelSource } from "@/lib/types/channel";
import { proxyIfNeeded } from "./proxy-url";

/**
 * Returns a copy of the channel with all source URLs wrapped through
 * the /api/proxy route when NEXT_PUBLIC_USE_PROXY=true.
 * Called by VideoPlayer before handing the channel to FailoverManager.
 */
export function applyProxyToChannel(channel: Channel): Channel {
  return {
    ...channel,
    sources: channel.sources.map((src) => ({
      ...src,
      url: proxyIfNeeded(src.url, src.format),
    })),
  };
}
