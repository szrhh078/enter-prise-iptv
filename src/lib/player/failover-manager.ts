"use client";

import type { Channel, ChannelSource, PlayerEngineId } from "@/lib/types/channel";
import type { PlayerEngine, PlayerEngineError, QualityLevel } from "@/lib/types/player";
import { createEngine, resolveEngineId } from "./player-manager";
import { rankSourcesForFailover } from "./health-scoring";

export type FailoverState =
  | "idle"
  | "loading"
  | "playing"
  | "buffering"
  | "retrying"
  | "switching_source"
  | "all_sources_failed";

export interface FailoverManagerEvents {
  onStateChange?: (state: FailoverState) => void;
  /** Fired every time the active source changes (initial attach + every failover) */
  onSourceChange?: (source: ChannelSource, index: number, total: number) => void;
  onQualityLevels?: (levels: QualityLevel[]) => void;
  onError?: (error: PlayerEngineError, source: ChannelSource) => void;
  /** Fired when every source (primary + all backups) has been exhausted */
  onAllSourcesFailed?: () => void;
  /** Reported asynchronously so the admin dashboard's health view stays live */
  onHealthUpdate?: (sourceId: string, success: boolean, responseMs: number) => void;
}

interface FailoverConfig {
  globalDefaultEngine: PlayerEngineId;
  maxRetriesPerSource: number; // retry the SAME source this many times before moving on
  retryBackoffMs: number; // base backoff, doubled each retry attempt
  autoFailoverEnabled: boolean;
}

const DEFAULT_CONFIG: FailoverConfig = {
  globalDefaultEngine: "hls.js",
  maxRetriesPerSource: 2,
  retryBackoffMs: 1500,
  autoFailoverEnabled: true,
};

/**
 * Drives a single <video> element through a channel's full list of sources
 * (primary + up to 5 backups), automatically retrying and failing over
 * WITHOUT a page refresh. This is the object the <VideoPlayer> component
 * instantiates per-channel-mount.
 */
export class FailoverManager {
  private channel: Channel;
  private videoEl: HTMLVideoElement;
  private events: FailoverManagerEvents;
  private config: FailoverConfig;

  private rankedSources: ChannelSource[];
  private currentSourceIdx = 0;
  private currentEngine: PlayerEngine | null = null;
  private retryCountForCurrentSource = 0;
  private destroyed = false;
  private attachStartedAt = 0;

  constructor(
    channel: Channel,
    videoEl: HTMLVideoElement,
    events: FailoverManagerEvents,
    config: Partial<FailoverConfig> = {}
  ) {
    this.channel = channel;
    this.videoEl = videoEl;
    this.events = events;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.rankedSources = rankSourcesForFailover(channel.sources.filter((s) => s.url));

    if (this.rankedSources.length === 0) {
      throw new Error(`Channel "${channel.name}" has no playable sources configured.`);
    }
  }

  async start() {
    this.currentSourceIdx = 0;
    await this.attachCurrentSource();
  }

  /** Manually force a switch to the next backup (used by a "Try next source" UI button). */
  async skipToNextSource() {
    await this.advanceToNextSource("manual_skip");
  }

  destroy() {
    this.destroyed = true;
    this.currentEngine?.destroy();
    this.currentEngine = null;
  }

  // ---------------------------------------------------------------------

  private setState(state: FailoverState) {
    if (!this.destroyed) this.events.onStateChange?.(state);
  }

  private get currentSource(): ChannelSource {
    const src = this.rankedSources[this.currentSourceIdx];
    if (!src) throw new Error("FailoverManager: source index out of range");
    return src;
  }

  private async attachCurrentSource() {
    if (this.destroyed) return;
    const source = this.currentSource;
    this.attachStartedAt = performance.now();

    this.currentEngine?.destroy();
    const engineId = resolveEngineId(this.channel, source, this.config.globalDefaultEngine);
    this.currentEngine = createEngine(engineId);

    this.setState("loading");
    this.events.onSourceChange?.(source, this.currentSourceIdx, this.rankedSources.length);

    try {
      await this.currentEngine.attach(
        this.videoEl,
        {
          url: source.url,
          format: source.format,
          headers: source.headers,
          drm: source.drm,
          autoplay: true,
        },
        {
          onReady: () => this.handleReady(),
          onError: (err) => this.handleError(err),
          onBuffering: (buffering) => this.setState(buffering ? "buffering" : "playing"),
          onQualityLevels: (levels) => this.events.onQualityLevels?.(levels),
        }
      );
    } catch (err) {
      this.handleError({ kind: "unknown", message: String(err), fatal: true, raw: err });
    }
  }

  private handleReady() {
    if (this.destroyed) return;
    this.retryCountForCurrentSource = 0;
    this.setState("playing");
    const responseMs = Math.round(performance.now() - this.attachStartedAt);
    this.events.onHealthUpdate?.(this.currentSource.id, true, responseMs);
  }

  private async handleError(error: PlayerEngineError) {
    if (this.destroyed) return;
    this.events.onError?.(error, this.currentSource);
    const responseMs = Math.round(performance.now() - this.attachStartedAt);
    this.events.onHealthUpdate?.(this.currentSource.id, false, responseMs);

    if (!error.fatal) return; // non-fatal errors are absorbed by the engine itself

    if (!this.config.autoFailoverEnabled) {
      this.setState("all_sources_failed");
      this.events.onAllSourcesFailed?.();
      return;
    }

    // Geo-block / expired errors: skip retries on this source entirely, go straight to next.
    if (error.kind === "geo_block") {
      await this.advanceToNextSource("geo_block");
      return;
    }

    if (this.retryCountForCurrentSource < this.config.maxRetriesPerSource) {
      this.retryCountForCurrentSource += 1;
      this.setState("retrying");
      const backoff = this.config.retryBackoffMs * 2 ** (this.retryCountForCurrentSource - 1);
      await delay(backoff);
      if (this.destroyed) return;
      await this.attachCurrentSource();
      return;
    }

    await this.advanceToNextSource("retries_exhausted");
  }

  private async advanceToNextSource(_reason: string) {
    if (this.destroyed) return;
    this.retryCountForCurrentSource = 0;

    const nextIdx = this.currentSourceIdx + 1;
    if (nextIdx >= this.rankedSources.length) {
      this.setState("all_sources_failed");
      this.events.onAllSourcesFailed?.();
      return;
    }

    this.setState("switching_source");
    this.currentSourceIdx = nextIdx;
    await this.attachCurrentSource(); // no page refresh — same <video> element reused
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
