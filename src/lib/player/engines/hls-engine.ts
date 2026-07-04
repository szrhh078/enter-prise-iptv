"use client";

import type {
  AttachOptions,
  PlayerEngine,
  PlayerEngineEvents,
  QualityLevel,
} from "@/lib/types/player";

/**
 * HLS.js adapter. This is the default engine for the platform: it works in
 * every modern browser (Chrome/Firefox/Edge/desktop Safari falls back to
 * native HLS automatically via PlayerManager) and gives us ABR + low-latency
 * controls that the native <video> tag doesn't expose.
 */
export class HlsJsEngine implements PlayerEngine {
  readonly id = "hls.js" as const;
  private hls: import("hls.js").default | null = null;
  private videoEl: HTMLVideoElement | null = null;

  async attach(videoEl: HTMLVideoElement, options: AttachOptions, events: PlayerEngineEvents) {
    const HlsModule = (await import("hls.js")).default;

    if (!HlsModule.isSupported()) {
      events.onError?.({
        kind: "unknown",
        message: "HLS.js is not supported in this browser",
        fatal: true,
      });
      return;
    }

    this.videoEl = videoEl;
    this.hls = new HlsModule({
      enableWorker: true,
      lowLatencyMode: true,
      backBufferLength: 90,
      xhrSetup: (xhr) => {
        if (options.headers) {
          for (const [k, v] of Object.entries(options.headers)) xhr.setRequestHeader(k, v);
        }
      },
    });

    this.hls.on(HlsModule.Events.MANIFEST_PARSED, () => {
      events.onReady?.();
      events.onQualityLevels?.(this.getQualityLevels());
      if (options.autoplay) videoEl.play().catch(() => void 0);
    });

    this.hls.on(HlsModule.Events.LEVEL_SWITCHED, (_evt, data) => {
      const level = this.hls?.levels[data.level];
      if (level) events.onBitrateChange?.(level.bitrate);
    });

    this.hls.on(HlsModule.Events.BUFFER_APPENDING, () => events.onBuffering?.(true));
    this.hls.on(HlsModule.Events.FRAG_BUFFERED, () => events.onBuffering?.(false));

    this.hls.on(HlsModule.Events.ERROR, (_evt, data) => {
      if (!data.fatal) return;

      let kind: import("@/lib/types/player").PlayerErrorKind = "unknown";
      if (data.type === HlsModule.ErrorTypes.NETWORK_ERROR) {
        kind = data.response?.code === 403 ? "geo_block" : "network";
      } else if (data.type === HlsModule.ErrorTypes.MEDIA_ERROR) {
        kind = "media";
      } else if (data.details?.includes("manifest")) {
        kind = "manifest";
      }

      events.onError?.({ kind, message: data.details ?? "HLS fatal error", fatal: true, raw: data });
    });

    this.hls.loadSource(options.url);
    this.hls.attachMedia(videoEl);
  }

  detach() {
    this.hls?.detachMedia();
  }

  setQuality(levelId: string | number | "auto") {
    if (!this.hls) return;
    this.hls.currentLevel = levelId === "auto" ? -1 : Number(levelId);
  }

  getQualityLevels(): QualityLevel[] {
    if (!this.hls) return [];
    return this.hls.levels.map((lvl, idx) => ({
      id: idx,
      height: lvl.height,
      bitrate: lvl.bitrate,
      label: lvl.height ? `${lvl.height}p` : `${Math.round(lvl.bitrate / 1000)}kbps`,
    }));
  }

  destroy() {
    this.hls?.destroy();
    this.hls = null;
    this.videoEl = null;
  }
}
