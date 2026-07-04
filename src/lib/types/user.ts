export type StaffRole = "super_admin" | "admin" | "moderator" | "editor";

/** Granular permission flags, configurable per role via /admin/roles */
export interface RolePermissions {
  roleId: StaffRole;
  channels: { view: boolean; create: boolean; edit: boolean; delete: boolean; bulkEdit: boolean };
  sources: { test: boolean; replace: boolean; addBackup: boolean };
  playlists: { import: boolean; export: boolean; merge: boolean; deleteSchedule: boolean };
  ads: { manage: boolean };
  headlines: { manage: boolean };
  donations: { manage: boolean };
  analytics: { view: boolean };
  staff: { manage: boolean }; // super_admin only in practice
  updatedAt: number;
}

/** `staffUsers/{uid}` — mirrors Firebase Auth custom claim `role` */
export interface StaffUser {
  uid: string;
  email: string;
  displayName: string;
  role: StaffRole;
  isActive: boolean;
  createdAt: number;
  lastLoginAt: number | null;
}

/** `users/{uid}` — end-viewer profile (favorites/history live in subcollections) */
export interface AppUser {
  uid: string;
  email?: string;
  displayName?: string;
  country?: string;
  createdAt: number;
}

export interface FavoriteEntry {
  channelId: string;
  channelName: string;
  channelLogoUrl?: string;
  pinned: boolean;
  pinnedOrder?: number;
  addedAt: number;
}

export interface HistoryEntry {
  id: string;
  channelId: string;
  channelName: string;
  channelLogoUrl?: string;
  watchedAt: number;
  durationMs: number;
}
