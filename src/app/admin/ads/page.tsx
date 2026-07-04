"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, ToggleLeft, ToggleRight } from "lucide-react";
import { collection, getDocs } from "firebase/firestore";
import { getDb } from "@/lib/firebase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { converter } from "@/lib/utils/firestore-converters";
import type { Advertisement, AdType } from "@/lib/types/ads";
import { toast } from "sonner";

const AD_TYPE_LABELS: Record<AdType, string> = {
  header_banner: "Header Banner",
  footer_banner: "Footer Banner",
  sidebar_banner: "Sidebar Banner",
  homepage_hero: "Homepage Hero",
  popup: "Popup",
  floating: "Floating",
  marquee: "Marquee / Scrolling",
};

const EMPTY_AD = {
  name: "", type: "header_banner" as AdType,
  imageUrl: "", targetUrl: "", htmlContent: "",
  priority: 0,
  frequency: { maxPerSession: 3, cooldownMinutes: 30 },
  targeting: { countries: [] as string[], devices: [] as string[] },
  schedule: { startDate: Date.now(), endDate: null as number | null },
  isActive: true,
};

export default function AdminAdsPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY_AD);
  const [showForm, setShowForm] = useState(false);

  const { data: ads = [] } = useQuery({
    queryKey: ["admin-ads"],
    queryFn: () =>
      getDocs(collection(getDb(), "ads").withConverter(converter<Advertisement>())).then((s) =>
        s.docs.map((d) => d.data()).sort((a, b) => b.priority - a.priority)
      ),
    staleTime: 30_000,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!r.ok) throw new Error(await r.text());
    },
    onSuccess: () => {
      toast.success("Ad created");
      setForm(EMPTY_AD);
      setShowForm(false);
      qc.invalidateQueries({ queryKey: ["admin-ads"] });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      fetch(`/api/ads?id=${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-ads"] }),
  });

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-[var(--font-display)]">Advertisements</h1>
          <p className="text-sm text-[var(--color-muted)]">Manage ad placements across the platform</p>
        </div>
        <Button size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-4 w-4 mr-1.5" /> New Ad
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader><CardTitle>New Advertisement</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Ad Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Summer Banner 2025" />
            </div>
            <div className="space-y-1.5">
              <Label>Ad Type / Slot</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as AdType })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(AD_TYPE_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Image URL</Label>
              <Input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://…/banner.jpg" />
            </div>
            <div className="space-y-1.5">
              <Label>Click-through URL</Label>
              <Input value={form.targetUrl} onChange={(e) => setForm({ ...form, targetUrl: e.target.value })} placeholder="https://advertiser.com" />
            </div>
            <div className="sm:col-span-2 space-y-1.5">
              <Label>Custom HTML (optional — overrides image)</Label>
              <textarea
                value={form.htmlContent}
                onChange={(e) => setForm({ ...form, htmlContent: e.target.value })}
                placeholder="<div>Custom ad HTML…</div>"
                rows={3}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2 text-sm font-mono resize-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-signal)]"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Priority (higher = shown first)</Label>
              <Input
                type="number" min={0} max={100}
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Max shows per session (popups/floating)</Label>
              <Input
                type="number" min={1}
                value={form.frequency.maxPerSession}
                onChange={(e) => setForm({ ...form, frequency: { ...form.frequency, maxPerSession: Number(e.target.value) } })}
              />
            </div>
            <div className="sm:col-span-2 flex gap-2">
              <Button onClick={() => createMutation.mutate()} disabled={!form.name || createMutation.isPending}>
                {createMutation.isPending ? "Creating…" : "Create Ad"}
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {ads.map((ad) => (
          <Card key={ad.id}>
            <CardContent className="pt-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{ad.name}</p>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    <Badge variant="outline">{AD_TYPE_LABELS[ad.type]}</Badge>
                    <Badge variant="muted" className="font-mono text-xs">Priority {ad.priority}</Badge>
                  </div>
                </div>
                <button onClick={() => toggleMutation.mutate({ id: ad.id, isActive: !ad.isActive })}>
                  {ad.isActive
                    ? <ToggleRight className="h-6 w-6 text-[var(--color-signal)]" />
                    : <ToggleLeft className="h-6 w-6 text-[var(--color-muted)]" />}
                </button>
              </div>
              <div className="flex items-center gap-4 text-xs text-[var(--color-muted)] font-mono">
                <span>👁 {ad.impressions} impr.</span>
                <span>🖱 {ad.clicks} clicks</span>
                {ad.impressions > 0 && (
                  <span>CTR {((ad.clicks / ad.impressions) * 100).toFixed(1)}%</span>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        {ads.length === 0 && (
          <p className="sm:col-span-2 text-sm text-[var(--color-muted)] py-8 text-center">No ads configured yet.</p>
        )}
      </div>
    </div>
  );
}
