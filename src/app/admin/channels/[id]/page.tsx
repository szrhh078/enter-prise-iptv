"use client";

import { use, useState, useEffect } from "react";
import { useChannel } from "@/lib/queries/channels";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, TestTube2, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { PLAYER_ENGINE_CATALOG } from "@/lib/player/player-manager";
import { HEALTH_STATUS_LABELS, HEALTH_STATUS_COLOR } from "@/lib/utils/constants";
import type { Channel, ChannelSource } from "@/lib/types/channel";
import { initialHealth } from "@/lib/player/health-scoring";
import { toast } from "sonner";
import Link from "next/link";

interface SourceRowProps {
  source: ChannelSource;
  index: number;
  onChange: (updated: ChannelSource) => void;
  onRemove: () => void;
  onTest: () => void;
  testing: boolean;
}

function SourceRow({ source, index, onChange, onRemove, onTest, testing }: SourceRowProps) {
  const hColor = HEALTH_STATUS_COLOR[source.health.status] ?? "var(--color-muted)";
  return (
    <div className="rounded-lg border border-[var(--color-border)] p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Badge variant={index === 0 ? "default" : "muted"} className="shrink-0">
          {index === 0 ? "Primary" : `Backup ${index}`}
        </Badge>
        <span className="h-2 w-2 rounded-full shrink-0" style={{ background: hColor }} />
        <span className="text-xs text-[var(--color-muted)]">
          {HEALTH_STATUS_LABELS[source.health.status]} · Score {source.health.score}/100
        </span>
        <div className="ml-auto flex gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onTest} disabled={testing || !source.url}>
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <TestTube2 className="h-3.5 w-3.5" />}
          </Button>
          {index > 0 && (
            <Button variant="ghost" size="icon" className="h-7 w-7 hover:text-[var(--color-danger)]" onClick={onRemove}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">Stream URL</Label>
        <Input
          value={source.url}
          onChange={(e) => onChange({ ...source, url: e.target.value })}
          placeholder="https://live.example.com/stream.m3u8"
          className="font-mono text-xs"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs">Format</Label>
          <Select value={source.format} onValueChange={(v) => onChange({ ...source, format: v as ChannelSource["format"] })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="hls">HLS (.m3u8)</SelectItem>
              <SelectItem value="dash">DASH (.mpd)</SelectItem>
              <SelectItem value="progressive">Progressive (MP4)</SelectItem>
              <SelectItem value="unknown">Auto-detect</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Engine override</Label>
          <Select
            value={source.playerEngine ?? ""}
            onValueChange={(v) => onChange({ ...source, playerEngine: v as ChannelSource["playerEngine"] || undefined })}
          >
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Inherit" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="">Inherit from channel/global</SelectItem>
              {Object.entries(PLAYER_ENGINE_CATALOG).map(([id, info]) => (
                <SelectItem key={id} value={id}>{info.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Switch
          checked={source.isAdminOverride}
          onCheckedChange={(v) => onChange({ ...source, isAdminOverride: v })}
        />
        <Label className="text-xs cursor-pointer">
          Lock — protect from auto-import overwrite
        </Label>
      </div>
    </div>
  );
}

export default function ChannelEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = id === "new";
  const router = useRouter();
  const qc = useQueryClient();

  const { data: existing, isLoading } = useChannel(isNew ? null : id);

  const [form, setForm] = useState<Partial<Channel>>({
    name: "", logoUrl: "", categoryId: "", categoryName: "",
    country: "UN", language: "und", tags: [],
    status: "enabled", isAdminOverride: true,
    playerEngineOverride: undefined,
    sources: [{
      id: "new-0", priority: 0, url: "", format: "hls",
      addedBy: "admin", isAdminOverride: true,
      health: initialHealth(), createdAt: Date.now(), updatedAt: Date.now(),
    }],
  });
  const [testingSourceIdx, setTestingSourceIdx] = useState<number | null>(null);

  useEffect(() => {
    if (existing && !isNew) setForm(existing);
  }, [existing, isNew]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const endpoint = isNew ? "/api/channels" : `/api/channels/${id}`;
      const method = isNew ? "POST" : "PATCH";
      const res = await fetch(endpoint, {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: () => {
      toast.success(isNew ? "Channel created" : "Channel updated");
      qc.invalidateQueries({ queryKey: ["admin-channels"] });
      router.push("/admin/channels");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const testSource = async (idx: number) => {
    const src = form.sources?.[idx];
    if (!src?.url) return;
    setTestingSourceIdx(idx);
    try {
      const res = await fetch("/api/sources/test", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: src.url }),
      });
      const data = await res.json() as { result: { status: string; responseMs: number } };
      toast[data.result.status === "online" ? "success" : "error"](
        `${data.result.status.toUpperCase()} — ${data.result.responseMs}ms`
      );
    } catch {
      toast.error("Test failed");
    } finally {
      setTestingSourceIdx(null);
    }
  };

  const addSource = () => {
    const sources = form.sources ?? [];
    if (sources.length >= 6) { toast.error("Maximum 6 sources (1 primary + 5 backups)"); return; }
    setForm({
      ...form,
      sources: [
        ...sources,
        {
          id: `new-${sources.length}`, priority: sources.length as ChannelSource["priority"],
          url: "", format: "hls", addedBy: "admin", isAdminOverride: true,
          health: initialHealth(), createdAt: Date.now(), updatedAt: Date.now(),
        },
      ],
    });
  };

  if (!isNew && isLoading) {
    return <div className="animate-pulse h-96 rounded-xl bg-[var(--color-surface-2)]" />;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Link href="/admin/channels">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold font-[var(--font-display)]">
            {isNew ? "New Channel" : "Edit Channel"}
          </h1>
          {!isNew && <p className="text-xs font-mono text-[var(--color-muted)]">{id}</p>}
        </div>
      </div>

      {/* Basic metadata */}
      <Card>
        <CardHeader><CardTitle>Channel Info</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 space-y-1.5">
            <Label>Channel Name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="ESPN HD" />
          </div>
          <div className="space-y-1.5">
            <Label>Logo URL</Label>
            <Input value={form.logoUrl ?? ""} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://…/logo.png" />
          </div>
          <div className="space-y-1.5">
            <Label>Category Name</Label>
            <Input value={form.categoryName ?? ""} onChange={(e) => setForm({ ...form, categoryName: e.target.value })} placeholder="Sports" />
          </div>
          <div className="space-y-1.5">
            <Label>Country (ISO 3166-1 alpha-2)</Label>
            <Input value={form.country ?? "UN"} onChange={(e) => setForm({ ...form, country: e.target.value.toUpperCase() })} placeholder="US" maxLength={2} />
          </div>
          <div className="space-y-1.5">
            <Label>Language (ISO 639-1)</Label>
            <Input value={form.language ?? "und"} onChange={(e) => setForm({ ...form, language: e.target.value.toLowerCase() })} placeholder="en" maxLength={3} />
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={form.status ?? "enabled"} onValueChange={(v) => setForm({ ...form, status: v as "enabled" | "disabled" })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="enabled">Enabled</SelectItem>
                <SelectItem value="disabled">Disabled</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Default Player Engine</Label>
            <Select value={form.playerEngineOverride ?? ""} onValueChange={(v) => setForm({ ...form, playerEngineOverride: v as Channel["playerEngineOverride"] || undefined })}>
              <SelectTrigger><SelectValue placeholder="Use global default" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="">Use global default</SelectItem>
                {Object.entries(PLAYER_ENGINE_CATALOG).map(([id, info]) => (
                  <SelectItem key={id} value={id}>{info.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Sources */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Stream Sources</CardTitle>
            <Button variant="outline" size="sm" onClick={addSource} disabled={(form.sources?.length ?? 0) >= 6}>
              <Plus className="h-4 w-4 mr-1" /> Add Backup
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {(form.sources ?? []).map((src, idx) => (
            <SourceRow
              key={src.id}
              source={src}
              index={idx}
              onChange={(updated) => {
                const sources = [...(form.sources ?? [])];
                sources[idx] = updated;
                setForm({ ...form, sources });
              }}
              onRemove={() => {
                const sources = (form.sources ?? []).filter((_, i) => i !== idx)
                  .map((s, i) => ({ ...s, priority: i as ChannelSource["priority"] }));
                setForm({ ...form, sources });
              }}
              onTest={() => testSource(idx)}
              testing={testingSourceIdx === idx}
            />
          ))}
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !form.name}>
          {saveMutation.isPending ? "Saving…" : isNew ? "Create Channel" : "Save Changes"}
        </Button>
        <Button variant="outline" onClick={() => router.push("/admin/channels")}>Cancel</Button>
      </div>
    </div>
  );
}
