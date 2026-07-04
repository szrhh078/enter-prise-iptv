import { create } from "zustand";
import type { PlayerEngineId } from "@/lib/types/channel";
import type { FailoverState } from "@/lib/player/failover-manager";
import type { QualityLevel } from "@/lib/types/player";

interface PlayerStoreState {
  activeChannelId: string | null;
  activeSourceIndex: number;
  totalSources: number;
  state: FailoverState;
  engineId: PlayerEngineId | null;
  qualityLevels: QualityLevel[];
  selectedQuality: string | number | "auto";
  volume: number;
  muted: boolean;
  lastError: string | null;

  setActiveChannel: (channelId: string | null) => void;
  setSourceProgress: (index: number, total: number) => void;
  setState: (state: FailoverState) => void;
  setEngine: (engineId: PlayerEngineId) => void;
  setQualityLevels: (levels: QualityLevel[]) => void;
  setSelectedQuality: (q: string | number | "auto") => void;
  setVolume: (v: number) => void;
  setMuted: (m: boolean) => void;
  setError: (msg: string | null) => void;
  reset: () => void;
}

const initialState = {
  activeChannelId: null,
  activeSourceIndex: 0,
  totalSources: 0,
  state: "idle" as FailoverState,
  engineId: null,
  qualityLevels: [],
  selectedQuality: "auto" as const,
  volume: 1,
  muted: false,
  lastError: null,
};

/** Global player UI state — the FailoverManager itself lives in a component ref, not here. */
export const usePlayerStore = create<PlayerStoreState>((set) => ({
  ...initialState,
  setActiveChannel: (channelId) => set({ activeChannelId: channelId, lastError: null }),
  setSourceProgress: (index, total) => set({ activeSourceIndex: index, totalSources: total }),
  setState: (state) => set({ state }),
  setEngine: (engineId) => set({ engineId }),
  setQualityLevels: (qualityLevels) => set({ qualityLevels }),
  setSelectedQuality: (selectedQuality) => set({ selectedQuality }),
  setVolume: (volume) => set({ volume, muted: volume === 0 }),
  setMuted: (muted) => set({ muted }),
  setError: (lastError) => set({ lastError }),
  reset: () => set(initialState),
}));
