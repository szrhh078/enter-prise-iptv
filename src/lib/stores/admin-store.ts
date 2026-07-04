import { create } from "zustand";
import type { StaffRole } from "@/lib/types/user";

interface AdminState {
  uid: string | null;
  email: string | null;
  role: StaffRole | null;
  selectedChannelIds: Set<string>;
  setSession: (uid: string | null, email: string | null, role: StaffRole | null) => void;
  toggleChannelSelection: (id: string) => void;
  clearSelection: () => void;
  selectAll: (ids: string[]) => void;
}

export const useAdminStore = create<AdminState>((set) => ({
  uid: null,
  email: null,
  role: null,
  selectedChannelIds: new Set(),
  setSession: (uid, email, role) => set({ uid, email, role }),
  toggleChannelSelection: (id) =>
    set((s) => {
      const next = new Set(s.selectedChannelIds);
      next.has(id) ? next.delete(id) : next.add(id);
      return { selectedChannelIds: next };
    }),
  clearSelection: () => set({ selectedChannelIds: new Set() }),
  selectAll: (ids) => set({ selectedChannelIds: new Set(ids) }),
}));
