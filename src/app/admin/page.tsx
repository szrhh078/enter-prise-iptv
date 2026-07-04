"use client";

import { useQuery } from "@tanstack/react-query";
import {
  TvMinimalPlay, Users, Activity, TrendingUp, AlertCircle, Wifi, WifiOff, Clock
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from "recharts";
import type { AnalyticsDaily } from "@/lib/types/analytics";

function StatCard({ title, value, icon: Icon, sub, color = "var(--color-signal)" }:
  { title: string; value: string | number; icon: React.ElementType; sub?: string; color?: string }) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between pt-4">
        <div>
          <p className="text-xs text-[var(--color-muted)] uppercase tracking-wider">{title}</p>
          <p className="text-2xl font-bold font-mono mt-1">{value}</p>
          {sub && <p className="text-xs text-[var(--color-muted)] mt-0.5">{sub}</p>}
        </div>
        <div className="p-2 rounded-lg" style={{ background: `${color}18` }}>
          <Icon className="h-5 w-5" style={{ color }} />
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminDashboardPage() {
  const { data } = useQuery<{ rollups: AnalyticsDaily[] }>({
    queryKey: ["analytics", "summary", 14],
    queryFn: () => fetch("/api/analytics/summary?days=14").then((r) => r.json()),
    staleTime: 5 * 60_000,
  });

  const rollups = data?.rollups ?? [];
  const latest = rollups[rollups.length - 1];
  const avgUptime = latest ? Math.round(latest.avgUptimePercent) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-[var(--font-display)]">Control Room</h1>
        <p className="text-sm text-[var(--color-muted)]">Platform overview · last 14 days</p>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Active Users Today"
          value={latest?.activeUsers ?? "—"}
          icon={Users}
          sub="Unique sessions"
        />
        <StatCard
          title="Total Plays Today"
          value={latest?.totalPlays ?? "—"}
          icon={TvMinimalPlay}
          sub="Start events"
        />
        <StatCard
          title="Avg Stream Uptime"
          value={`${avgUptime}%`}
          icon={Activity}
          color={avgUptime >= 90 ? "var(--color-signal)" : avgUptime >= 70 ? "var(--color-live)" : "var(--color-danger)"}
          sub="Rolling 7-day average"
        />
        <StatCard
          title="Watch Time Today"
          value={latest ? `${Math.round((latest.totalWatchMs ?? 0) / 3_600_000)}h` : "—"}
          icon={Clock}
          sub="Total across all users"
        />
      </div>

      {/* Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Active Users</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={rollups}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--color-muted)" }} />
              <YAxis tick={{ fontSize: 11, fill: "var(--color-muted)" }} />
              <Tooltip
                contentStyle={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", borderRadius: "8px" }}
                labelStyle={{ color: "var(--color-muted)" }}
                itemStyle={{ color: "var(--color-signal)" }}
              />
              <Line type="monotone" dataKey="activeUsers" stroke="var(--color-signal)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Top channels */}
      {latest?.topChannels?.length ? (
        <Card>
          <CardHeader><CardTitle>Top Channels Today</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {latest.topChannels.slice(0, 10).map((ch, idx) => (
                <div key={ch.channelId} className="flex items-center gap-3 text-sm">
                  <span className="font-mono text-xs text-[var(--color-muted)] w-5">{idx + 1}</span>
                  <span className="flex-1 truncate">{ch.name}</span>
                  <Badge variant="muted" className="font-mono">{ch.plays} plays</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Top countries */}
      {latest?.topCountries?.length ? (
        <Card>
          <CardHeader><CardTitle>Top Countries</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {latest.topCountries.slice(0, 15).map((c) => (
                <Badge key={c.country} variant="outline" className="font-mono">
                  {c.country} · {c.users}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
