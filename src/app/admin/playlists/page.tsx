"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, RefreshCw, Trash2, CheckCircle2, Clock, AlertTriangle, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { PRESET_SOURCES } from "@/lib/config/preset-sources";
import { REFRESH_INTERVAL_LABELS } from "@/lib/m3u/scheduler";
import { toast } from "sonner";
import { adminDb } from "@/lib/firebase/admin";
import type { PlaylistSource } from "@/lib/m3u/scheduler";
import { getDb } from "@/lib/firebase/client";
import { collection, getDocs } from "firebase/firestore";

function usePlaylistSources() {
  return useQuery({
    queryKey: ["playlist-sources"],
    queryFn: async () => {
      const snap = await getDocs(collection(getDb(), "playlistSources"));
      return snap.docs.map((d) => d.data() as PlaylistSource);
    },
    staleTime: 30_000,
  });
}

interface ImportFormState {
  name: string;
  url: string;
  format: "m3u" | "json";
  fallbackCategoryName: string;
  refreshInterval: PlaylistSource["refreshInterval"];
}

const EMPTY_FORM: ImportFormState = {
  name: "", url: "", format: "m3u",
  fallbackCategoryName: "General", refreshInterval: "1h",
};

export default function AdminPlaylistsPage() {
  const qc = useQueryClient();
  const { data: sources = [], isLoading } = usePlaylistSources();
  const [form, setForm] = useState<ImportFormState>(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);

  const importMutation = useMutation({
    mutationFn: async (data: ImportFormState) => {
      const endpoint = data.format === "json"
        ? "/api/playlists/import-json"
        : "/api/playlists/import";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.name,
          url: data.url,
          fallbackCategoryName: data.fallbackCategoryName,
          refreshInterval: data.refreshInterval,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: (result) => {
      toast.success(
        `Import complete — ${result.summary?.created ?? result.created ?? 0} new, ` +
        `${result.summary?.updated ?? result.updated ?? 0} updated`
      );
      setForm(EMPTY_FORM);
      setShowForm(false);
      qc.invalidateQueries({ queryKey: ["playlist-sources"] });
    },
    onError: (e: Error) => toast.error(`Import failed: ${e.message}`),
  });

  const syncNowMutation = useMutation({
    mutationFn: async (sourceId: string) => {
      const source = sources.find((s) => s.id === sourceId);
      if (!source) throw new Error("Source not found");
      const endpoint = source.url.endsWith(".json")
        ? "/api/playlists/import-json"
        : "/api/playlists/import";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playlistSourceId: sourceId,
          name: source.name,
          url: source.url,
          fallbackCategoryName: source.fallbackCategoryName,
          refreshInterval: source.refreshInterval,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: () => {
      toast.success("Sync complete");
      qc.invalidateQueries({ queryKey: ["playlist-sources"] });
    },
  });

  const loadPreset = (preset: (typeof PRESET_SOURCES)[number]) => {
    setForm({
      name: preset.name,
      url: preset.url,
      format: preset.format,
      fallbackCategoryName: preset.fallbackCategoryName,
      refreshInterval: preset.refreshInterval,
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-[var(--font-display)]">Playlists & Import</h1>
          <p className="text-sm text-[var(--color-muted)]">Manage M3U/JSON sources and scheduled auto-refresh</p>
        </div>
        <div className="flex gap-2">
          <a href="/api/playlists/export" download>
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4 mr-1.5" /> Export M3U
            </Button>
          </a>
          <Button size="sm" onClick={() => setShowForm((v) => !v)}>
            <Plus className="h-4 w-4 mr-1.5" /> Add Source
          </Button>
        </div>
      </div>

      {/* Add / edit form */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New Playlist Source</CardTitle>
            <CardDescription>Enter a URL or load one of the preset sources below</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="My Playlist" />
            </div>
            <div className="space-y-1.5">
              <Label>URL</Label>
              <Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://…" />
            </div>
            <div className="space-y-1.5">
              <Label>Format</Label>
              <Select value={form.format} onValueChange={(v) => setForm({ ...form, format: v as "m3u" | "json" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="m3u">M3U / M3U8</SelectItem>
                  <SelectItem value="json">JSON</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Default Category</Label>
              <Input value={form.fallbackCategoryName} onChange={(e) => setForm({ ...form, fallbackCategoryName: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Auto-refresh interval</Label>
              <Select value={form.refreshInterval} onValueChange={(v) => setForm({ ...form, refreshInterval: v as PlaylistSource["refreshInterval"] })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(REFRESH_INTERVAL_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2 flex gap-2">
              <Button
                onClick={() => importMutation.mutate(form)}
                disabled={!form.url || !form.name || importMutation.isPending}
              >
                {importMutation.isPending ? "Importing…" : "Import Now"}
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Registered sources */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--color-muted)] uppercase tracking-wider">
          Registered Sources ({sources.length})
        </h2>
        {isLoading && (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl bg-[var(--color-surface-2)] animate-pulse" />
            ))}
          </div>
        )}
        {sources.map((s) => (
          <Card key={s.id}>
            <CardContent className="flex items-center gap-4 py-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-medium text-sm">{s.name}</p>
                  <Badge variant={s.isActive ? "default" : "muted"}>
                    {s.isActive ? "Active" : "Paused"}
                  </Badge>
                  <Badge variant="outline" className="font-mono text-xs">
                    {REFRESH_INTERVAL_LABELS[s.refreshInterval]}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--color-muted)] truncate mt-0.5">{s.url}</p>
                {s.lastImportedAt && (
                  <p className="text-xs text-[var(--color-muted)] flex items-center gap-1 mt-0.5">
                    <Clock className="h-3 w-3" />
                    Last synced {new Date(s.lastImportedAt).toLocaleString()}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => syncNowMutation.mutate(s.id)}
                  disabled={syncNowMutation.isPending}
                >
                  <RefreshCw className="h-3.5 w-3.5 mr-1" />
                  Sync Now
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      {/* Preset quick-add buttons */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--color-muted)] uppercase tracking-wider">
          Quick-Add Presets
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PRESET_SOURCES.map((preset) => {
            const alreadyAdded = sources.some((s) => s.url === preset.url);
            return (
              <Card
                key={preset.url}
                className={alreadyAdded ? "opacity-60" : "cursor-pointer hover:border-[var(--color-signal)] transition-colors"}
                onClick={() => !alreadyAdded && loadPreset(preset)}
              >
                <CardContent className="pt-4 pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{preset.name}</p>
                      <p className="text-xs text-[var(--color-muted)] mt-0.5">{preset.description}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <Badge variant="outline" className="text-[10px] font-mono">{preset.format.toUpperCase()}</Badge>
                      {alreadyAdded && <CheckCircle2 className="h-4 w-4 text-[var(--color-signal)]" />}
                    </div>
                  </div>
                  <Badge variant="muted" className="mt-2 text-[10px]">
                    {REFRESH_INTERVAL_LABELS[preset.refreshInterval]}
                  </Badge>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
