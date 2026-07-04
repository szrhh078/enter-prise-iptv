"use client";

import type { AttachOptions, PlayerEngine, PlayerEngineEvents, QualityLevel } from "@/lib/types/player";

/**
 * Shaka Player adapter — Google's player, the strongest choice for DASH
 * and for any channel requiring DRM (Widevine/PlayReady/FairPlay).
 * Admins typically assign this engine specifically to DRM-protected or
 * DASH-only channels rather than setting it as the global default.
 */
export class ShakaEngine implements PlayerEngine {
  readonly id = "shaka" as const;
  private player: import("shaka-player/dist/shaka-player.ui").Player | null = null;

  async attach(videoEl: HTMLVideoElement, options: AttachOptions, events: PlayerEngineEvents) {
    const shaka = await import("shaka-player/dist/shaka-player.ui");
    shaka.polyfill.installAll();

    if (!shaka.Player.isBrowserSupported()) {
      events.onError?.({ kind: "unknown", message: "Shaka Player unsupported in this browser", fatal: true });
      return;
    }

    this.player = new shaka.Player(videoEl);

    if (options.drm) {
      this.player.configure({
        drm: {
          servers: {
            "com.widevine.alpha": options.drm.type === "widevine" ? options.drm.licenseUrl : "",
            "com.microsoft.playready": options.drm.type === "playready" ? options.drm.licenseUrl : "",
          },
        },
      });
    }

    if (options.headers) {
      this.player
        .getNetworkingEngine()
        ?.registerRequestFilter((_type, request) => {
          Object.assign(request.headers, options.headers);
        });
    }

    this.player.addEventListener("error", (evt) => {
      const detail = (evt as unknown as { detail: { code: number; message?: string } }).detail;
      events.onError?.({
        kind: detail.code >= 1000 && detail.code < 2000 ? "network" : "media",
        message: detail.message ?? `Shaka error ${detail.code}`,
        fatal: true,
        raw: detail,
      });
    });

    this.player.addEventListener("buffering", (evt) => {
      events.onBuffering?.((evt as unknown as { buffering: boolean }).buffering);
    });

    this.player.addEventListener("adaptation", () => {
      const stats = this.player?.getStats();
      if (stats) events.onBitrateChange?.(stats.streamBandwidth);
    });

    try {
      await this.player.load(options.url);
      events.onReady?.();
      events.onQualityLevels?.(this.getQualityLevels());
      if (options.autoplay) videoEl.play().catch(() => void 0);
    } catch (err) {
      events.onError?.({ kind: "manifest", message: "Failed to load manifest via Shaka", fatal: true, raw: err });
    }
  }

  detach() {
    this.player?.unload();
  }

  setQuality(levelId: string | number | "auto") {
    if (!this.player) return;
    if (levelId === "auto") {
      this.player.configure({ abr: { enabled: true } });
      return;
    }
    const tracks = this.player.getVariantTracks();
    const track = tracks[Number(levelId)];
    if (track) {
      this.player.configure({ abr: { enabled: false } });
      this.player.selectVariantTrack(track, true);
    }
  }

  getQualityLevels(): QualityLevel[] {
    if (!this.player) return [];
    return this.player.getVariantTracks().map((t, idx) => ({
      id: idx,
      height: t.height ?? 0,
      bitrate: t.bandwidth ?? 0,
      label: t.height ? `${t.height}p` : `${Math.round((t.bandwidth ?? 0) / 1000)}kbps`,
    }));
  }

  destroy() {
    this.player?.destroy();
    this.player = null;
  }
}
