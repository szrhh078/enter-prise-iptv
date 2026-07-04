"use client";

import type { PlayerEngine, PlayerEngineId } from "@/lib/types/player";
import type { Channel, ChannelSource, StreamFormat } from "@/lib/types/channel";
import { HlsJsEngine } from "./engines/hls-engine";
import { NativeEngine, canPlayNatively } from "./engines/native-engine";
import { VideoJsEngine } from "./engines/videojs-engine";
import { ShakaEngine } from "./engines/shaka-engine";

export const PLAYER_ENGINE_CATALOG: Record<
  PlayerEngineId,
  { label: string; supportsHls: boolean; supportsDash: boolean; supportsDrm: boolean }
> = {
  "hls.js": { label: "HLS.js", supportsHls: true, supportsDash: false, supportsDrm: false },
  native: { label: "Native HTML5", supportsHls: true, supportsDash: false, supportsDrm: false },
  "video.js": { label: "Video.js", supportsHls: true, supportsDash: true, supportsDrm: false },
  shaka: { label: "Shaka Player", supportsHls: true, supportsDash: true, supportsDrm: true },
};

function instantiate(id: PlayerEngineId): PlayerEngine {
  switch (id) {
    case "hls.js":
      return new HlsJsEngine();
    case "native":
      return new NativeEngine();
    case "video.js":
      return new VideoJsEngine();
    case "shaka":
      return new ShakaEngine();
  }
}

/**
 * Resolves which engine to use for a given channel + source, honoring the
 * admin-configured priority:
 *   1. Source-level explicit override (set per backup URL)
 *   2. Channel-level explicit override (admin pinned this channel to an engine)
 *   3. DRM or DASH requirement -> force Shaka (only engine that reliably does both)
 *   4. Global default engine (from playerPreferences/global)
 *   5. Native fallback if the chosen engine can't run in this browser
 */
export function resolveEngineId(
  channel: Channel,
  source: ChannelSource,
  globalDefault: PlayerEngineId
): PlayerEngineId {
  if (source.playerEngine) return source.playerEngine;
  if (channel.playerEngineOverride) return channel.playerEngineOverride;
  if (source.drm) return "shaka";
  if (source.format === "dash") return globalDefault === "video.js" ? "video.js" : "shaka";

  if (globalDefault === "native" && !canPlayNatively(source.format as StreamFormat)) {
    return "hls.js";
  }
  return globalDefault;
}

export function createEngine(id: PlayerEngineId): PlayerEngine {
  return instantiate(id);
}
