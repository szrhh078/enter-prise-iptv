"use client";

import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Pencil, Trash2, ToggleLeft, ToggleRight, CheckSquare, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdminStore } from "@/lib/stores/admin-store";
import type { Channel } from "@/lib/types/channel";
import { HEALTH_STATUS_COLOR, HEALTH_STATUS_LABELS } from "@/lib/utils/constants";
import { toast } from "sonner";
import Link from "next/link";

function useChannels(q: string, categoryId: string, status: string) {
  return useQuery({
    queryKey: ["admin-channels", q, categoryId, status],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (categoryId) params.set("categoryId", categoryId);
      if (status) params.set("status", status);
      return fetch(`/api/channels?${params}`).then((r) => r.json()) as Promise<{ channels: Channel[] }>;
    },
    staleTime: 30_000,
  });
}

export default function AdminChannelsPage() {
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const { selectedChannelIds, toggleChannelSelection, clearSelection, selectAll } = useAdminStore();
  const qc = useQueryClient();

  const { data, isLoading } = useChannels(debouncedQ, categoryId, statusFilter);
  const channels = data?.channels ?? [];

  const handleSearch = (val: string) => {
    setQ(val);
    clearTimeout((handleSearch as { t?: ReturnType<typeof setTimeout> }).t);
    (handleSearch as { t?: ReturnType<typeof setTimeout> }).t = setTimeout(() => setDebouncedQ(val), 350);
  };

  const bulkMutation = useMutation({
    mutationFn: (payload: { action: string; channelIds: string[] }) =>
      fetch("/api/channels/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then((r) => r.json()),
    onSuccess: (_, { action }) => {
      toast.success(`Bulk ${action} applied`);
      clearSelection();
      qc.invalidateQueries({ queryKey: ["admin-channels"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => fetch(`/api/channels/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Channel deleted");
      qc.invalidateQueries({ queryKey: ["admin-channels"] });
    },
  });

  const patchMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Channel> }) =>
      fetch(`/api/channels/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-channels"] }),
  });

  const hasSelection = selectedChannelIds.size > 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-[var(--font-display)]">Channels</h1>
          <p className="text-sm text-[var(--color-muted)]">{channels.length} channels shown</p>
        </div>
        <div className="flex gap-2">
          <a href="/api/playlists/export" download>
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4 mr-1" />
              Export M3U
            </Button>
          </a>
          <Link href="/admin/channels/new">
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1" />
              New Channel
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-muted)]" />
          <Input placeholder="Search channels…" value={q} onChange={(e) => handleSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All statuses</SelectItem>
            <SelectItem value="enabled">Enabled</SelectItem>
            <SelectItem value="disabled">Disabled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Bulk actions bar */}
      {hasSelection && (
        <div className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5">
          <span className="text-sm font-medium">{selectedChannelIds.size} selected</span>
          <div className="flex gap-2 ml-auto">
            <Button variant="secondary" size="sm" onClick={() => bulkMutation.mutate({ action: "enable", channelIds: [...selectedChannelIds] })}>
              Enable
            </Button>
            <Button variant="secondary" size="sm" onClick={() => bulkMutation.mutate({ action: "disable", channelIds: [...selectedChannelIds] })}>
              Disable
            </Button>
            <Button variant="destructive" size="sm" onClick={() => bulkMutation.mutate({ action: "delete", channelIds: [...selectedChannelIds] })}>
              Delete
            </Button>
            <Button variant="ghost" size="sm" onClick={clearSelection}>Cancel</Button>
          </div>
        </div>
      )}

      {/* Table */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8">
              <button onClick={() => selectedChannelIds.size === channels.length ? clearSelection() : selectAll(channels.map((c) => c.id))}>
                <CheckSquare className="h-4 w-4 text-[var(--color-muted)]" />
              </button>
            </TableHead>
            <TableHead>Channel</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Country</TableHead>
            <TableHead>Health</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Engine</TableHead>
            <TableHead>Sources</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading &&
            Array.from({ length: 10 }).map((_, i) => (
              <TableRow key={i}>
                {Array.from({ length: 9 }).map((_, j) => (
                  <TableCell key={j}>
                    <div className="h-4 rounded bg-[var(--color-surface-2)] animate-pulse" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          {channels.map((ch) => {
            const hColor = HEALTH_STATUS_COLOR[ch.overallHealth] ?? "var(--color-muted)";
            return (
              <TableRow key={ch.id} className={selectedChannelIds.has(ch.id) ? "bg-[var(--color-surface-2)]" : ""}>
                <TableCell>
                  <input
                    type="checkbox"
                    checked={selectedChannelIds.has(ch.id)}
                    onChange={() => toggleChannelSelection(ch.id)}
                    className="accent-[var(--color-signal)]"
                  />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{ch.name}</span>
                    {ch.isAdminOverride && <Badge variant="default" className="text-[10px] px-1.5 py-0">Locked</Badge>}
                  </div>
                </TableCell>
                <TableCell className="text-[var(--color-muted)] text-sm">{ch.categoryName}</TableCell>
                <TableCell className="font-mono text-xs text-[var(--color-muted)]">{ch.country}</TableCell>
                <TableCell>
                  <span className="flex items-center gap-1.5 text-xs" style={{ color: hColor }}>
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: hColor }} />
                    {HEALTH_STATUS_LABELS[ch.overallHealth]}
                  </span>
                </TableCell>
                <TableCell>
                  <button
                    onClick={() => patchMutation.mutate({ id: ch.id, data: { status: ch.status === "enabled" ? "disabled" : "enabled" } })}
                    className="flex items-center gap-1 text-xs"
                  >
                    {ch.status === "enabled" ? (
                      <ToggleRight className="h-5 w-5 text-[var(--color-signal)]" />
                    ) : (
                      <ToggleLeft className="h-5 w-5 text-[var(--color-muted)]" />
                    )}
                    <span className={ch.status === "enabled" ? "text-[var(--color-signal)]" : "text-[var(--color-muted)]"}>
                      {ch.status}
                    </span>
                  </button>
                </TableCell>
                <TableCell className="font-mono text-xs text-[var(--color-muted)]">
                  {ch.playerEngineOverride ?? "default"}
                </TableCell>
                <TableCell className="font-mono text-xs text-[var(--color-muted)]">
                  {ch.sources.length}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Link href={`/admin/channels/${ch.id}`}>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:text-[var(--color-danger)]"
                      onClick={() => {
                        if (confirm(`Delete "${ch.name}"?`)) deleteMutation.mutate(ch.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
