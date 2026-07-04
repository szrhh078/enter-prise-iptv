"use client";

import { useQuery } from "@tanstack/react-query";
import { collection, getDocs, orderBy, query, limit } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { Wifi, WifiOff, AlertTriangle, Clock, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HEALTH_STATUS_LABELS, HEALTH_STATUS_COLOR } from "@/lib/utils/constants";
import { toast } from "sonner";

interface StreamHealthDoc {
  channelId: string;
  status: string;
  lastCheckedAt: number;
  sources: Array<{
    id: string; priority: number; status: string;
    score: number; uptimePercent: number;
    avgResponseMs: number | null; consecutiveFailures: number;
  }>;
}

const STATUS_ICONS: Record<string, React.ElementType> = {
  online: Wifi, offline: WifiOff, slow: Activity,
  geo_blocked: AlertTriangle, expired: AlertTriangle, broken_manifest: AlertTriangle,
};

export default function AdminSourcesPage() {
  const { data: healthDocs = [], isLoading, refetch } = useQuery({
    queryKey: ["stream-health"],
    queryFn: async () => {
      const q = query(collection(getDb(), "streamHealth"), orderBy("lastCheckedAt", "desc"), limit(200));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as StreamHealthDoc);
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const online = healthDocs.filter((d) => d.status === "online").length;
  const offline = healthDocs.filter((d) => d.status === "offline").length;
  const degraded = healthDocs.filter((d) => ["slow","geo_blocked","expired","broken_manifest"].includes(d.status)).length;

  const triggerHealthCheck = async () => {
    try {
      const r = await fetch("/api/monitor/health-check?pageSize=50", {
        headers: { Authorization: `Bearer ${process.env.NEXT_PUBLIC_CRON_SECRET ?? ""}` },
      });
      if (!r.ok) throw new Error("Health check failed");
      toast.success("Health check queued — results will appear in ~30 seconds");
      setTimeout(() => refetch(), 30_000);
    } catch {
      toast.error("Could not trigger health check — check server logs");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-[var(--font-display)]">Stream Monitoring</h1>
          <p className="text-sm text-[var(--color-muted)]">Live health status for all channel sources</p>
        </div>
        <Button variant="outline" size="sm" onClick={triggerHealthCheck}>
          <Activity className="h-4 w-4 mr-1.5" /> Run Health Check
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Online", count: online, color: "var(--color-signal)", icon: Wifi },
          { label: "Degraded", count: degraded, color: "var(--color-live)", icon: AlertTriangle },
          { label: "Offline", count: offline, color: "var(--color-danger)", icon: WifiOff },
        ].map(({ label, count, color, icon: Icon }) => (
          <Card key={label}>
            <CardContent className="flex items-center justify-between pt-4">
              <div>
                <p className="text-xs text-[var(--color-muted)] uppercase tracking-wider">{label}</p>
                <p className="text-2xl font-bold font-mono mt-1">{count}</p>
              </div>
              <div className="p-2 rounded-lg" style={{ background: `${color}18` }}>
                <Icon className="h-5 w-5" style={{ color }} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Health table */}
      <Card>
        <CardHeader><CardTitle>Recent Health Checks ({healthDocs.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--color-surface-2)] text-[var(--color-muted)]">
                <tr>
                  <th className="text-left h-10 px-4 text-xs uppercase tracking-wide">Channel</th>
                  <th className="text-left h-10 px-4 text-xs uppercase tracking-wide">Status</th>
                  <th className="text-left h-10 px-4 text-xs uppercase tracking-wide">Sources</th>
                  <th className="text-left h-10 px-4 text-xs uppercase tracking-wide">Best Score</th>
                  <th className="text-left h-10 px-4 text-xs uppercase tracking-wide">Last Checked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {isLoading && Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 5 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 rounded bg-[var(--color-surface-2)] animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))}
                {healthDocs.map((doc) => {
                  const hColor = HEALTH_STATUS_COLOR[doc.status] ?? "var(--color-muted)";
                  const Icon = STATUS_ICONS[doc.status] ?? Activity;
                  const bestScore = Math.max(...doc.sources.map((s) => s.score));
                  return (
                    <tr key={doc.channelId} className="hover:bg-[var(--color-surface-2)] transition-colors">
                      <td className="px-4 py-2.5 font-mono text-xs text-[var(--color-muted)]">
                        {doc.channelId.slice(0, 12)}…
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-1.5 text-xs" style={{ color: hColor }}>
                          <Icon className="h-3.5 w-3.5" />
                          {HEALTH_STATUS_LABELS[doc.status]}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex gap-1">
                          {doc.sources.map((src) => {
                            const c = HEALTH_STATUS_COLOR[src.status] ?? "var(--color-muted)";
                            return (
                              <span
                                key={src.id}
                                title={`${src.priority === 0 ? "Primary" : `Backup ${src.priority}`}: ${src.status} (${src.score}/100)`}
                                className="h-2.5 w-2.5 rounded-full"
                                style={{ background: c }}
                              />
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <div className="h-1.5 w-20 rounded-full bg-[var(--color-surface-2)] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${bestScore}%`, background: bestScore > 70 ? "var(--color-signal)" : bestScore > 40 ? "var(--color-live)" : "var(--color-danger)" }}
                            />
                          </div>
                          <span className="text-xs font-mono text-[var(--color-muted)]">{bestScore}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[var(--color-muted)]">
                        {doc.lastCheckedAt ? new Date(doc.lastCheckedAt).toLocaleTimeString() : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
