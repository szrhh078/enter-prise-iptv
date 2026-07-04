"use client";

import { useQuery } from "@tanstack/react-query";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import type { AnalyticsDaily } from "@/lib/types/analytics";

const PALETTE = [
  "var(--color-signal)", "#06b6d4", "#8b5cf6",
  "#ec4899", "#f97316", "#22c55e", "#eab308",
];

export default function AdminAnalyticsPage() {
  const [days, setDays] = useState("14");

  const { data, isLoading } = useQuery<{ rollups: AnalyticsDaily[] }>({
    queryKey: ["analytics-summary", days],
    queryFn: () => fetch(`/api/analytics/summary?days=${days}`).then((r) => r.json()),
    staleTime: 5 * 60_000,
  });

  const rollups = data?.rollups ?? [];
  const latest = rollups[rollups.length - 1];

  const totalPlays = rollups.reduce((s, r) => s + r.totalPlays, 0);
  const totalUsers = rollups.reduce((s, r) => s + r.activeUsers, 0);
  const totalWatchHrs = Math.round(rollups.reduce((s, r) => s + r.totalWatchMs, 0) / 3_600_000);
  const avgUptime = rollups.length
    ? Math.round(rollups.reduce((s, r) => s + r.avgUptimePercent, 0) / rollups.length)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold font-[var(--font-display)]">Analytics</h1>
          <p className="text-sm text-[var(--color-muted)]">Aggregated viewer & stream metrics</p>
        </div>
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="14">Last 14 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: "Total Plays", value: totalPlays.toLocaleString() },
          { label: "Active Users", value: totalUsers.toLocaleString() },
          { label: "Watch Hours", value: `${totalWatchHrs.toLocaleString()}h` },
          {
            label: "Avg Uptime",
            value: `${avgUptime}%`,
            color: avgUptime >= 90 ? "var(--color-signal)" : avgUptime >= 70 ? "var(--color-live)" : "var(--color-danger)",
          },
        ].map(({ label, value, color }) => (
          <Card key={label}>
            <CardContent className="pt-4">
              <p className="text-xs text-[var(--color-muted)] uppercase tracking-wider">{label}</p>
              <p className="text-2xl font-bold font-mono mt-1" style={color ? { color } : {}}>
                {isLoading ? "—" : value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Plays over time */}
      <Card>
        <CardHeader><CardTitle>Daily Plays</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={rollups}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--color-muted)" }} />
              <YAxis tick={{ fontSize: 11, fill: "var(--color-muted)" }} />
              <Tooltip contentStyle={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
              <Line type="monotone" dataKey="totalPlays" name="Plays" stroke="var(--color-signal)" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="activeUsers" name="Users" stroke="#06b6d4" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Top channels bar */}
        <Card>
          <CardHeader><CardTitle>Top Channels (Latest Day)</CardTitle></CardHeader>
          <CardContent>
            {latest?.topChannels?.length ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={latest.topChannels.slice(0, 10)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "var(--color-muted)" }} />
                  <YAxis
                    type="category" dataKey="name" width={110}
                    tick={{ fontSize: 10, fill: "var(--color-muted)" }}
                    tickFormatter={(v: string) => v.length > 14 ? v.slice(0, 14) + "…" : v}
                  />
                  <Tooltip contentStyle={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
                  <Bar dataKey="plays" fill="var(--color-signal)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-[var(--color-muted)] py-8 text-center">No data yet</p>
            )}
          </CardContent>
        </Card>

        {/* Top countries pie */}
        <Card>
          <CardHeader><CardTitle>Top Countries (Latest Day)</CardTitle></CardHeader>
          <CardContent>
            {latest?.topCountries?.length ? (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie
                      data={latest.topCountries.slice(0, 7)}
                      dataKey="users"
                      nameKey="country"
                      cx="50%" cy="50%"
                      outerRadius={70}
                      label={({ country, percent }: { country: string; percent: number }) =>
                        `${country} ${(percent * 100).toFixed(0)}%`
                      }
                      labelLine={false}
                    >
                      {latest.topCountries.slice(0, 7).map((_, i) => (
                        <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap gap-2 mt-2">
                  {latest.topCountries.slice(0, 7).map((c, i) => (
                    <Badge key={c.country} variant="outline" className="font-mono text-xs gap-1">
                      <span className="h-2 w-2 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
                      {c.country} · {c.users}
                    </Badge>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-[var(--color-muted)] py-8 text-center">No data yet</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
