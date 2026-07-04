"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play, Pause, Volume2, VolumeX, Maximize, Minimize,
  SkipForward, Loader2, WifiOff
} from "lucide-react";
import { FailoverManager } from "@/lib/player/failover-manager";
import { applyProxyToChannel } from "@/lib/player/with-proxy";
import { usePlayerAnalytics } from "@/lib/analytics/player-hooks";
import type { Channel } from "@/lib/types/channel";
import type { PlayerPreferences } from "@/lib/types/channel";
import { usePlayerStore } from "@/lib/stores/player-store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";
import { HEALTH_STATUS_LABELS } from "@/lib/utils/constants";

interface VideoPlayerProps {
  channel: Channel;
  preferences?: PlayerPreferences;
  className?: string;
}

export function VideoPlayer({ channel, preferences, className }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const managerRef = useRef<FailoverManager | null>(null);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showControls, setShowControlsState] = useState(true);

  const {
    state, activeSourceIndex, totalSources,
    qualityLevels, volume, muted, lastError, engineId,
    setState, setSourceProgress, setQualityLevels,
    setVolume, setMuted, setError, setEngine, reset,
  } = usePlayerStore();

  // Analytics wired to Firebase Analytics (G-KG6YT188G9) + Firestore beacon
  const analytics = usePlayerAnalytics(channel, engineId);

  const revealControls = useCallback(() => {
    setShowControlsState(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => setShowControlsState(false), 3000);
  }, []);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !channel.sources.length) return;

    reset();
    managerRef.current?.destroy();

    // Apply proxy wrapper so all sources are delivered CORS-safe
    const proxiedChannel = applyProxyToChannel(channel);

    const manager = new FailoverManager(
      proxiedChannel,
      videoEl,
      {
        onStateChange: (s) => {
          setState(s);
          if (s === "playing") analytics.onReady();
        },
        onSourceChange: (source, idx, total) => {
          setSourceProgress(idx, total);
          analytics.onSourceChange(source, idx, total);
        },
        onQualityLevels: setQualityLevels,
        onError: (err) => { setError(err.message); analytics.onError(err); },
        onAllSourcesFailed: () => setState("all_sources_failed"),
        onHealthUpdate: (sourceId, _ok, _ms) => void sourceId,
      },
      {
        globalDefaultEngine: preferences?.defaultEngine ?? "hls.js",
        maxRetriesPerSource: preferences?.maxRetriesPerSource ?? 2,
        retryBackoffMs: preferences?.retryBackoffMs ?? 1500,
        autoFailoverEnabled: preferences?.autoFailoverEnabled !== false,
      }
    );

    managerRef.current = manager;
    manager.start().catch(console.error);

    return () => {
      analytics.onUnmount();
      manager.destroy();
      managerRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel.id]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = volume;
    v.muted = muted;
  }, [volume, muted]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    v.paused ? v.play().catch(() => void 0) : v.pause();
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.();
  };

  const isLoading = state === "loading" || state === "retrying" || state === "switching_source";
  const isFailed  = state === "all_sources_failed";

  return (
    <div
      ref={containerRef}
      className={cn("relative bg-black select-none overflow-hidden", className)}
      onMouseMove={revealControls}
      onTouchStart={revealControls}
      style={{ aspectRatio: "16/9" }}
    >
      <video ref={videoRef} className="absolute inset-0 h-full w-full object-contain" playsInline muted={muted} />

      {/* Loading */}
      <AnimatePresence>
        {isLoading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50">
            <Loader2 className="h-10 w-10 animate-spin text-[var(--color-signal)]" />
            <p className="text-sm text-[var(--color-muted)]">
              {state === "switching_source" ? `Source ${activeSourceIndex + 1}/${totalSources}…`
               : state === "retrying" ? "Retrying…" : "Connecting…"}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* All failed */}
      <AnimatePresence>
        {isFailed && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/85 p-6 text-center">
            <WifiOff className="h-12 w-12 text-[var(--color-danger)]" />
            <h3 className="font-semibold text-lg">All sources unavailable</h3>
            <p className="text-sm text-[var(--color-muted)] max-w-xs">{lastError ?? "Could not connect to any stream source."}</p>
            <Button variant="outline" onClick={() => managerRef.current?.skipToNextSource()}>Retry</Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Controls overlay */}
      <div
        className="absolute inset-0 flex flex-col justify-between transition-opacity duration-300 bg-gradient-to-t from-black/80 via-transparent to-black/40"
        style={{ opacity: showControls ? 1 : 0 }}
      >
        {/* Top row */}
        <div className="flex items-center gap-2 p-3">
          <Badge variant="live" className="flex items-center gap-1.5">
            <span className="signal-dot h-1.5 w-1.5 rounded-full bg-[var(--color-live)]" />
            LIVE
          </Badge>
          {engineId && <Badge variant="muted" className="font-mono text-xs">{engineId}</Badge>}
          {totalSources > 1 && (
            <Badge variant="muted" className="font-mono text-xs">SRC {activeSourceIndex + 1}/{totalSources}</Badge>
          )}
        </div>

        {/* Bottom controls */}
        <div className="flex items-center gap-2 p-3">
          <Button variant="ghost" size="icon" onClick={togglePlay}>
            {state === "playing" ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          </Button>

          <Button variant="ghost" size="icon" onClick={() => setMuted(!muted)}>
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </Button>

          <input type="range" min={0} max={1} step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-20 accent-[var(--color-signal)]"
          />

          <div className="ml-auto flex items-center gap-1">
            {totalSources > 1 && state !== "all_sources_failed" && (
              <Button variant="ghost" size="icon" onClick={() => managerRef.current?.skipToNextSource()} title="Next source">
                <SkipForward className="h-4 w-4" />
              </Button>
            )}

            {qualityLevels.length > 0 && (
              <select
                className="bg-transparent text-[var(--color-text)] text-xs border border-[var(--color-border)] rounded px-1 py-0.5"
                defaultValue="auto"
              >
                <option value="auto">Auto</option>
                {qualityLevels.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>{lvl.label}</option>
                ))}
              </select>
            )}

            <Button variant="ghost" size="icon" onClick={toggleFullscreen}>
              {document.fullscreenElement
                ? <Minimize className="h-4 w-4" />
                : <Maximize className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
