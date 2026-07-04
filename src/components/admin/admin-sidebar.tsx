"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Tv2, ListFilter, BarChart3, Megaphone, Rss,
  HeartHandshake, Users, Settings, LogOut, Shield, PlayCircle,
  FolderOpen, Activity
} from "lucide-react";
import { useAdminStore } from "@/lib/stores/admin-store";
import { ROLE_LABELS } from "@/lib/auth/rbac";
import { cn } from "@/lib/utils/cn";
import { APP_NAME } from "@/lib/utils/constants";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { href: "/admin", icon: LayoutDashboard, label: "Dashboard" },
      { href: "/admin/analytics", icon: BarChart3, label: "Analytics" },
    ],
  },
  {
    label: "Catalog",
    items: [
      { href: "/admin/channels", icon: Tv2, label: "Channels" },
      { href: "/admin/categories", icon: FolderOpen, label: "Categories" },
      { href: "/admin/sources", icon: Activity, label: "Monitoring" },
      { href: "/admin/playlists", icon: ListFilter, label: "Playlists & Import" },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/admin/headlines", icon: Rss, label: "Headlines / Ticker" },
      { href: "/admin/ads", icon: Megaphone, label: "Advertisements" },
      { href: "/admin/donations", icon: HeartHandshake, label: "Donations" },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/admin/roles", icon: Shield, label: "Roles & Staff" },
      { href: "/admin/settings", icon: Settings, label: "Settings" },
    ],
  },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const { email, role } = useAdminStore();

  const handleLogout = async () => {
    await fetch("/api/auth/session", { method: "DELETE" });
    window.location.href = "/admin/login";
  };

  return (
    <aside className="w-56 shrink-0 flex flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] h-full overflow-y-auto">
      <div className="flex items-center gap-2 px-4 py-4 border-b border-[var(--color-border)]">
        <Tv2 className="h-5 w-5 text-[var(--color-signal)]" />
        <span className="font-[var(--font-display)] font-bold text-sm">{APP_NAME}</span>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-2 mb-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--color-muted)]">
              {group.label}
            </p>
            {group.items.map(({ href, icon: Icon, label }) => {
              const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "flex items-center gap-2.5 px-2 py-2 rounded-lg text-sm transition-colors",
                    active
                      ? "bg-[var(--color-signal-dim)] text-[var(--color-signal)]"
                      : "text-[var(--color-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="px-3 py-3 border-t border-[var(--color-border)] space-y-2">
        <div className="px-2">
          <p className="text-xs font-medium truncate">{email ?? "—"}</p>
          {role && <p className="text-[10px] text-[var(--color-muted)]">{ROLE_LABELS[role]}</p>}
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2 px-2 py-2 rounded-lg text-sm text-[var(--color-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-danger)] transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Log out
        </button>
      </div>
    </aside>
  );
}
