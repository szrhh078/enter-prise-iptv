import { create } from "zustand";

interface UIState {
  sidebarOpen: boolean;
  activePopupAdId: string | null;
  dismissedPopupIds: Set<string>;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  showPopupAd: (id: string) => void;
  dismissPopupAd: (id: string) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  sidebarOpen: false,
  activePopupAdId: null,
  dismissedPopupIds: new Set(),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  showPopupAd: (id) => {
    if (get().dismissedPopupIds.has(id)) return;
    set({ activePopupAdId: id });
  },
  dismissPopupAd: (id) =>
    set((s) => ({
      activePopupAdId: null,
      dismissedPopupIds: new Set(s.dismissedPopupIds).add(id),
    })),
}));
