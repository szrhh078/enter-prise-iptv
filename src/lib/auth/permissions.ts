import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import type { RolePermissions, StaffRole } from "@/lib/types/user";
import { DEFAULT_ROLE_PERMISSIONS } from "./rbac";

/** Loads the admin-configurable permission matrix from Firestore, seeding defaults on first read. */
export async function getRolePermissions(role: StaffRole): Promise<RolePermissions> {
  const ref = adminDb.collection("rolePermissions").doc(role);
  const snap = await ref.get();
  if (snap.exists) return snap.data() as RolePermissions;

  const defaults: RolePermissions = {
    roleId: role,
    channels: {
      view: true,
      create: DEFAULT_ROLE_PERMISSIONS[role].channels,
      edit: DEFAULT_ROLE_PERMISSIONS[role].channels,
      delete: role !== "editor",
      bulkEdit: role !== "editor",
    },
    sources: {
      test: DEFAULT_ROLE_PERMISSIONS[role].sources,
      replace: DEFAULT_ROLE_PERMISSIONS[role].sources,
      addBackup: DEFAULT_ROLE_PERMISSIONS[role].sources,
    },
    playlists: {
      import: DEFAULT_ROLE_PERMISSIONS[role].playlists,
      export: true,
      merge: DEFAULT_ROLE_PERMISSIONS[role].playlists,
      deleteSchedule: DEFAULT_ROLE_PERMISSIONS[role].playlists,
    },
    ads: { manage: DEFAULT_ROLE_PERMISSIONS[role].ads },
    headlines: { manage: DEFAULT_ROLE_PERMISSIONS[role].headlines },
    donations: { manage: DEFAULT_ROLE_PERMISSIONS[role].donations },
    analytics: { view: DEFAULT_ROLE_PERMISSIONS[role].analytics },
    staff: { manage: DEFAULT_ROLE_PERMISSIONS[role].staff },
    updatedAt: Date.now(),
  };
  await ref.set(defaults);
  return defaults;
}
