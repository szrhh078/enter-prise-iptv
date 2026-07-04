"use client";

/**
 * Connects the FailoverManager event callbacks to the analytics layer.
 * Imported by VideoPlayer and spread into the FailoverManager constructor.
 */
import { useRef } from "react";
import {
  trackChannelPlay,
  trackChannelStop,
  trackFailover,
  trackStreamError,
} from "./events";
import type { Channel, ChannelSource } from "@/lib/types/channel";
import type { PlayerEngineError } from "@/lib/types/player";
import type { PlayerEngineId } from "@/lib/types/channel";

export function usePlayerAnalytics(channel: Channel, engineId: PlayerEngineId | null) {
  const playStartRef = useRef<number>(0);
  const currentSourceIdxRef = useRef<number>(0);

  const onReady = () => {
    playStartRef.current = Date.now();
    trackChannelPlay({
      channelId: channel.id,
      channelName: channel.name,
      categoryName: channel.categoryName,
      engine: engineId ?? undefined,
      sourceIndex: currentSourceIdxRef.current,
    });
  };

  const onSourceChange = (source: ChannelSource, idx: number, _total: number) => {
    if (idx > 0) {
      trackFailover({
        channelId: channel.id,
        fromSourceIndex: currentSourceIdxRef.current,
        toSourceIndex: idx,
        reason: "source_failed",
      });
    }
    currentSourceIdxRef.current = idx;
    void source;
  };

  const onError = (error: PlayerEngineError) => {
    trackStreamError({
      channelId: channel.id,
      channelName: channel.name,
      errorKind: error.kind,
      engine: engineId ?? undefined,
    });
  };

  const onUnmount = () => {
    if (playStartRef.current) {
      trackChannelStop({
        channelId: channel.id,
        channelName: channel.name,
        durationMs: Date.now() - playStartRef.current,
      });
    }
  };

  return { onReady, onSourceChange, onError, onUnmount };
}
