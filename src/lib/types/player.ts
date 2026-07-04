import type { PlayerEngineId, StreamFormat } from "./channel";

export interface PlayerEngineCapabilities {
  id: PlayerEngineId;
  label: string;
  supportsHls: boolean;
  supportsDash: boolean;
  supportsDrm: boolean;
  requiresClientLib: boolean;
}

export interface AttachOptions {
  url: string;
  format: StreamFormat;
  headers?: Record<string, string>;
  drm?: {
    type: "widevine" | "playready" | "fairplay" | "clearkey";
    licenseUrl: string;
    certificateUrl?: string;
  };
  startMuted?: boolean;
  autoplay?: boolean;
}

export interface PlayerEngineEvents {
  onReady?: () => void;
  onError?: (error: PlayerEngineError) => void;
  onBuffering?: (isBuffering: boolean) => void;
  onQualityLevels?: (levels: QualityLevel[]) => void;
  onBitrateChange?: (bitsPerSecond: number) => void;
}

export interface QualityLevel {
  id: string | number;
  height: number;
  bitrate: number;
  label: string;
}

export type PlayerErrorKind =
  | "network"
  | "manifest"
  | "media"
  | "drm"
  | "geo_block"
  | "unknown";

export interface PlayerEngineError {
  kind: PlayerErrorKind;
  message: string;
  fatal: boolean;
  raw?: unknown;
}

/** Implemented by every concrete engine adapter in lib/player/engines/*.ts */
export interface PlayerEngine {
  readonly id: PlayerEngineId;
  attach(videoEl: HTMLVideoElement, options: AttachOptions, events: PlayerEngineEvents): Promise<void>;
  detach(): void;
  setQuality(levelId: string | number | "auto"): void;
  getQualityLevels(): QualityLevel[];
  destroy(): void;
}
