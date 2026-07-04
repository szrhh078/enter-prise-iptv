"use client";

import type { AttachOptions, PlayerEngine, PlayerEngineEvents, QualityLevel } from "@/lib/types/player";

/**
 * Native engine — used when the browser can play HLS/DASH/MP4 directly
 * (Safari desktop/iOS for HLS, or any browser for progressive MP4/TS).
 * No bundle cost, lowest overhead, but no manual ABR control — the OS
 * decoder handles adaptive bitrate itself.
 */
export class NativeEngine implements PlayerEngine {
  readonly id = "native" as const;
  private videoEl: HTMLVideoElement | null = null;
  private onError?: (e: Event) => void;
  private onCanPlay?: () => void;
  private onWaiting?: () => void;
  private onPlaying?: () => void;

  async attach(videoEl: HTMLVideoElement, options: AttachOptions, events: PlayerEngineEvents) {
    this.videoEl = videoEl;

    this.onCanPlay = () => {
      events.onReady?.();
      if (options.autoplay) videoEl.play().catch(() => void 0);
    };
    this.onWaiting = () => events.onBuffering?.(true);
    this.onPlaying = () => events.onBuffering?.(false);
    this.onError = () => {
      const mediaError = videoEl.error;
      events.onError?.({
        kind: mediaError?.code === MediaError.MEDIA_ERR_NETWORK ? "network" : "media",
        message: mediaError?.message || "Native playback error",
        fatal: true,
        raw: mediaError,
      });
    };

    videoEl.addEventListener("canplay", this.onCanPlay);
    videoEl.addEventListener("waiting", this.onWaiting);
    videoEl.addEventListener("playing", this.onPlaying);
    videoEl.addEventListener("error", this.onError);

    videoEl.src = options.url;
    videoEl.load();
  }

  detach() {
    if (!this.videoEl) return;
    if (this.onCanPlay) this.videoEl.removeEventListener("canplay", this.onCanPlay);
    if (this.onWaiting) this.videoEl.removeEventListener("waiting", this.onWaiting);
    if (this.onPlaying) this.videoEl.removeEventListener("playing", this.onPlaying);
    if (this.onError) this.videoEl.removeEventListener("error", this.onError);
    this.videoEl.removeAttribute("src");
    this.videoEl.load();
  }

  setQuality(): void {
    // Native engine has no manual ABR control — no-op by design.
  }

  getQualityLevels(): QualityLevel[] {
    return [];
  }

  destroy() {
    this.detach();
    this.videoEl = null;
  }
}

/** Can the current browser natively play this URL format? */
export function canPlayNatively(format: "hls" | "dash" | "progressive" | "unknown"): boolean {
  if (typeof document === "undefined") return false;
  const video = document.createElement("video");
  if (format === "hls") return video.canPlayType("application/vnd.apple.mpegurl") !== "";
  if (format === "progressive") return true;
  return false; // DASH has no native browser support
}
