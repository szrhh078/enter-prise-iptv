import type { StaffRole } from "@/lib/types/user";

/** Static fallback permission matrix, used until `rolePermissions/{role}` loads from Firestore. */
export const DEFAULT_ROLE_PERMISSIONS: Record<StaffRole, Record<string, boolean>> = {
  super_admin: {
    channels: true, sources: true, playlists: true, ads: true,
    headlines: true, donations: true, analytics: true, staff: true,
  },
  admin: {
    channels: true, sources: true, playlists: true, ads: true,
    headlines: true, donations: true, analytics: true, staff: false,
  },
  moderator: {
    channels: true, sources: true, playlists: false, ads: false,
    headlines: true, donations: false, analytics: true, staff: false,
  },
  editor: {
    channels: true, sources: false, playlists: false, ads: false,
    headlines: false, donations: false, analytics: false, staff: false,
  },
};

export function can(role: StaffRole | null, area: string): boolean {
  if (!role) return false;
  return DEFAULT_ROLE_PERMISSIONS[role]?.[area] ?? false;
}

export const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  moderator: "Moderator",
  editor: "Editor",
};

export const ROLE_HIERARCHY: StaffRole[] = ["super_admin", "admin", "moderator", "editor"];

export function isAtLeast(role: StaffRole | null, minimum: StaffRole): boolean {
  if (!role) return false;
  return ROLE_HIERARCHY.indexOf(role) <= ROLE_HIERARCHY.indexOf(minimum);
}
