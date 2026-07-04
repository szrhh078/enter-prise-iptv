"use client";

import { useState, useEffect } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PLAYER_ENGINE_CATALOG } from "@/lib/player/player-manager";
import type { PlayerPreferences } from "@/lib/types/channel";
import type { PlayerEngineId } from "@/lib/types/channel";
import { toast } from "sonner";

const DEFAULT_PREFS: PlayerPreferences = {
  scope: "global",
  defaultEngine: "hls.js",
  fallbackOrder: ["hls.js", "native", "video.js", "shaka"],
  autoFailoverEnabled: true,
  maxRetriesPerSource: 2,
  retryBackoffMs: 1500,
  updatedAt: Date.now(),
};

export default function AdminSettingsPage() {
  const [prefs, setPrefs] = useState<PlayerPreferences>(DEFAULT_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getDoc(doc(getDb(), "playerPreferences", "global")).then((snap) => {
      if (snap.exists()) setPrefs(snap.data() as PlayerPreferences);
      setLoading(false);
    });
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await setDoc(doc(getDb(), "playerPreferences", "global"), { ...prefs, updatedAt: Date.now() });
      toast.success("Settings saved — all new playback sessions will use updated preferences");
    } catch {
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="animate-pulse h-8 w-48 rounded bg-[var(--color-surface-2)]" />;

  return (
    <div className="space-y-8 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold font-[var(--font-display)]">Platform Settings</h1>
        <p className="text-sm text-[var(--color-muted)]">Global defaults for the player engine and failover behaviour</p>
      </div>

      {/* Player engine */}
      <Card>
        <CardHeader>
          <CardTitle>Default Player Engine</CardTitle>
          <CardDescription>
            Used for all channels unless overridden at channel or source level.
            HLS.js is the best default for most streams.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Primary engine</Label>
            <Select
              value={prefs.defaultEngine}
              onValueChange={(v) => setPrefs({ ...prefs, defaultEngine: v as PlayerEngineId })}
            >
              <SelectTrigger className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PLAYER_ENGINE_CATALOG).map(([id, info]) => (
                  <SelectItem key={id} value={id}>
                    {info.label}
                    {info.supportsDrm && " · DRM"}
                    {info.supportsDash && " · DASH"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-[var(--color-muted)]">
              Shaka Player is recommended when channels use DASH or require DRM. HLS.js is fastest for standard HLS streams.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Failover */}
      <Card>
        <CardHeader>
          <CardTitle>Failover & Retry</CardTitle>
          <CardDescription>Controls how the player responds to stream failures</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Auto-failover to backup sources</p>
              <p className="text-xs text-[var(--color-muted)]">
                When the primary source fails, automatically switch to the next healthy backup
              </p>
            </div>
            <Switch
              checked={prefs.autoFailoverEnabled}
              onCheckedChange={(v) => setPrefs({ ...prefs, autoFailoverEnabled: v })}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Max retries per source: {prefs.maxRetriesPerSource}</Label>
            <input
              type="range" min={0} max={5} value={prefs.maxRetriesPerSource}
              onChange={(e) => setPrefs({ ...prefs, maxRetriesPerSource: Number(e.target.value) })}
              className="w-full accent-[var(--color-signal)]"
            />
            <p className="text-xs text-[var(--color-muted)]">
              Number of retry attempts on the same source before advancing to the next one
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>Retry base backoff: {prefs.retryBackoffMs}ms</Label>
            <input
              type="range" min={500} max={5000} step={250} value={prefs.retryBackoffMs}
              onChange={(e) => setPrefs({ ...prefs, retryBackoffMs: Number(e.target.value) })}
              className="w-full accent-[var(--color-signal)]"
            />
          </div>
        </CardContent>
      </Card>

      <Button onClick={save} disabled={saving}>
        {saving ? "Saving…" : "Save Settings"}
      </Button>
    </div>
  );
}
