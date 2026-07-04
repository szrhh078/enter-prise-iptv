"use client";

import type { AttachOptions, PlayerEngine, PlayerEngineEvents, QualityLevel } from "@/lib/types/player";

/**
 * Video.js adapter — chosen by admins for channels that benefit from
 * Video.js's plugin ecosystem (chapters, custom skins, ad insertion via
 * videojs-contrib-ads, etc). Wraps @videojs/http-streaming under the hood
 * for HLS/DASH.
 */
export class VideoJsEngine implements PlayerEngine {
  readonly id = "video.js" as const;
  private player: ReturnType<typeof import("video.js").default> | null = null;

  async attach(videoEl: HTMLVideoElement, options: AttachOptions, events: PlayerEngineEvents) {
    const videojs = (await import("video.js")).default;
    await import("video.js/dist/video-js.css");

    this.player = videojs(videoEl, {
      autoplay: options.autoplay ?? false,
      controls: false, // platform renders its own custom controls UI
      preload: "auto",
      sources: [{ src: options.url, type: this.mimeType(options.format) }],
      html5: {
        vhs: {
          overrideNative: true,
          withCredentials: false,
        },
      },
    });

    this.player.ready(() => events.onReady?.());
    this.player.on("waiting", () => events.onBuffering?.(true));
    this.player.on("playing", () => events.onBuffering?.(false));
    this.player.on("error", () => {
      const err = this.player?.error();
      events.onError?.({
        kind: "media",
        message: err?.message ?? "Video.js playback error",
        fatal: true,
        raw: err,
      });
    });

    const qualityLevels = (this.player as unknown as { qualityLevels?: () => unknown }).qualityLevels;
    if (typeof qualityLevels === "function") {
      events.onQualityLevels?.(this.getQualityLevels());
    }
  }

  private mimeType(format: AttachOptions["format"]) {
    if (format === "hls") return "application/x-mpegURL";
    if (format === "dash") return "application/dash+xml";
    return "video/mp4";
  }

  detach() {
    // Video.js fully owns the element; pause rather than detach mid-session.
    this.player?.pause();
  }

  setQuality(levelId: string | number | "auto") {
    const levels = (this.player as unknown as { qualityLevels?: () => Array<{ enabled: boolean }> })
      ?.qualityLevels?.();
    if (!levels) return;
    levels.forEach((lvl: { enabled: boolean }, idx: number) => {
      lvl.enabled = levelId === "auto" || idx === Number(levelId);
    });
  }

  getQualityLevels(): QualityLevel[] {
    const levels = (
      this.player as unknown as {
        qualityLevels?: () => Array<{ height: number; bitrate: number }> & { length: number };
      }
    )?.qualityLevels?.();
    if (!levels) return [];
    return Array.from({ length: levels.length }, (_, i) => {
      const lvl = levels[i]!;
      return { id: i, height: lvl.height, bitrate: lvl.bitrate, label: `${lvl.height}p` };
    });
  }

  destroy() {
    this.player?.dispose();
    this.player = null;
  }
}
