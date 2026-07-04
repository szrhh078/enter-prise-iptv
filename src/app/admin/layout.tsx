import { Suspense } from "react";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden bg-[var(--color-bg)]">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto p-6">
        <Suspense fallback={<div className="animate-pulse h-8 w-48 rounded bg-[var(--color-surface-2)]" />}>
          {children}
        </Suspense>
      </main>
    </div>
  );
}
