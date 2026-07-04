"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { collection, getDocs, doc, setDoc, addDoc } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { ROLE_HIERARCHY, ROLE_LABELS, DEFAULT_ROLE_PERMISSIONS } from "@/lib/auth/rbac";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { converter } from "@/lib/utils/firestore-converters";
import type { StaffUser, StaffRole } from "@/lib/types/user";
import { useState } from "react";
import { toast } from "sonner";
import { UserPlus } from "lucide-react";

function useStaffUsers() {
  return useQuery({
    queryKey: ["staff-users"],
    queryFn: async () => {
      const snap = await getDocs(
        collection(getDb(), "staffUsers").withConverter(converter<StaffUser>())
      );
      return snap.docs.map((d) => d.data());
    },
    staleTime: 60_000,
  });
}

const PERMISSION_AREAS = [
  { key: "channels", label: "Channels (view / create / edit / delete)" },
  { key: "sources", label: "Sources (test / replace / backups)" },
  { key: "playlists", label: "Playlists (import / export / merge)" },
  { key: "ads", label: "Advertisements" },
  { key: "headlines", label: "Headlines & Ticker" },
  { key: "donations", label: "Donations" },
  { key: "analytics", label: "Analytics" },
  { key: "staff", label: "Staff & Roles (Super Admin only)" },
] as const;

export default function AdminRolesPage() {
  const qc = useQueryClient();
  const { data: staff = [] } = useStaffUsers();

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<StaffRole>("editor");
  const [inviting, setInviting] = useState(false);

  // In production this would call a Cloud Function to create the Firebase Auth user
  // and set the custom claim; here we stub the Firestore staffUsers write.
  const handleInvite = async () => {
    if (!inviteEmail) return;
    setInviting(true);
    try {
      await addDoc(collection(getDb(), "staffUsers"), {
        email: inviteEmail,
        displayName: inviteEmail.split("@")[0],
        role: inviteRole,
        isActive: true,
        createdAt: Date.now(),
        lastLoginAt: null,
      });
      toast.success(`Invitation queued for ${inviteEmail} (${ROLE_LABELS[inviteRole]}). A Cloud Function will create their account and send the invite email.`);
      setInviteEmail("");
      qc.invalidateQueries({ queryKey: ["staff-users"] });
    } catch {
      toast.error("Failed to create invite");
    } finally {
      setInviting(false);
    }
  };

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ uid, isActive }: { uid: string; isActive: boolean }) => {
      await setDoc(doc(getDb(), "staffUsers", uid), { isActive }, { merge: true });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["staff-users"] }),
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold font-[var(--font-display)]">Roles & Permissions</h1>
        <p className="text-sm text-[var(--color-muted)]">Manage staff access levels</p>
      </div>

      {/* Role matrix — read-only reference */}
      <Card>
        <CardHeader><CardTitle>Permission Matrix</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="text-left py-2 pr-6 text-[var(--color-muted)] text-xs uppercase tracking-wide w-56">Area</th>
                  {ROLE_HIERARCHY.map((role) => (
                    <th key={role} className="text-center py-2 px-4 text-[var(--color-muted)] text-xs uppercase tracking-wide">
                      {ROLE_LABELS[role]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {PERMISSION_AREAS.map(({ key, label }) => (
                  <tr key={key}>
                    <td className="py-2.5 pr-6 text-sm">{label}</td>
                    {ROLE_HIERARCHY.map((role) => {
                      const allowed = DEFAULT_ROLE_PERMISSIONS[role][key] ?? false;
                      return (
                        <td key={role} className="py-2.5 px-4 text-center">
                          <span className={allowed ? "text-[var(--color-signal)]" : "text-[var(--color-border)]"}>
                            {allowed ? "✓" : "—"}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[var(--color-muted)] mt-4">
            Fine-grained per-role overrides (stored in <code>rolePermissions/{"{role}"}</code> in Firestore) can be
            managed via the Firebase console or a future UI panel.
          </p>
        </CardContent>
      </Card>

      {/* Invite staff */}
      <Card>
        <CardHeader><CardTitle>Invite Staff Member</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-3 items-end">
          <div className="space-y-1.5 flex-1 min-w-48">
            <Label>Email address</Label>
            <Input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="editor@example.com"
            />
          </div>
          <div className="space-y-1.5 w-40">
            <Label>Role</Label>
            <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as StaffRole)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ROLE_HIERARCHY.filter((r) => r !== "super_admin").map((r) => (
                  <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleInvite} disabled={inviting || !inviteEmail}>
            <UserPlus className="h-4 w-4 mr-1.5" />
            {inviting ? "Inviting…" : "Invite"}
          </Button>
        </CardContent>
      </Card>

      {/* Staff list */}
      <Card>
        <CardHeader><CardTitle>Staff Users ({staff.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {staff.map((user) => (
            <div key={user.uid} className="flex items-center gap-3 py-2 border-b border-[var(--color-border)] last:border-0">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user.displayName || user.email}</p>
                <p className="text-xs text-[var(--color-muted)] truncate">{user.email}</p>
              </div>
              <Badge variant={user.role === "super_admin" ? "default" : "muted"}>
                {ROLE_LABELS[user.role]}
              </Badge>
              <Switch
                checked={user.isActive}
                onCheckedChange={(checked) => toggleActiveMutation.mutate({ uid: user.uid, isActive: checked })}
              />
            </div>
          ))}
          {staff.length === 0 && (
            <p className="text-sm text-[var(--color-muted)] py-4 text-center">No staff users yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
