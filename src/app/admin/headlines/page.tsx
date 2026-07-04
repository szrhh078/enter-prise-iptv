"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useActiveHeadlines } from "@/lib/queries/headlines";
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Headline, HeadlineType } from "@/lib/types/headline";
import { toast } from "sonner";

const TYPE_LABELS: Record<HeadlineType, string> = {
  breaking_news: "Breaking News",
  announcement: "Announcement",
  ticker: "Ticker",
};

interface HeadlineForm {
  type: HeadlineType;
  message: string;
  style: { speed: number; color: string; backgroundColor: string; fontSize: number; position: "top" | "bottom" };
  isActive: boolean;
  priority: number;
}

const EMPTY_FORM: HeadlineForm = {
  type: "ticker",
  message: "",
  style: { speed: 80, color: "#e6eaf0", backgroundColor: "#131820", fontSize: 13, position: "top" },
  isActive: true,
  priority: 0,
};

export default function AdminHeadlinesPage() {
  const qc = useQueryClient();
  const { data: headlines = [] } = useActiveHeadlines();
  const [form, setForm] = useState<HeadlineForm>(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        ...form,
        schedule: { startDate: Date.now(), endDate: null },
      };
      if (editingId) {
        const r = await fetch(`/api/headlines?id=${editingId}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
        });
        if (!r.ok) throw new Error(await r.text());
      } else {
        const r = await fetch("/api/headlines", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
        });
        if (!r.ok) throw new Error(await r.text());
      }
    },
    onSuccess: () => {
      toast.success(editingId ? "Headline updated" : "Headline created");
      setForm(EMPTY_FORM); setEditingId(null); setShowForm(false);
      qc.invalidateQueries({ queryKey: ["headlines", "active"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => fetch(`/api/headlines?id=${id}`, { method: "DELETE" }),
    onSuccess: () => { toast.success("Deleted"); qc.invalidateQueries({ queryKey: ["headlines", "active"] }); },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      fetch(`/api/headlines?id=${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["headlines", "active"] }),
  });

  const editHeadline = (h: Headline) => {
    setForm({ type: h.type, message: h.message, style: h.style, isActive: h.isActive, priority: h.priority });
    setEditingId(h.id);
    setShowForm(true);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-[var(--font-display)]">Headlines & Ticker</h1>
          <p className="text-sm text-[var(--color-muted)]">Sitewide scrolling messages and breaking news banners</p>
        </div>
        <Button size="sm" onClick={() => { setForm(EMPTY_FORM); setEditingId(null); setShowForm(true); }}>
          <Plus className="h-4 w-4 mr-1.5" /> New Headline
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? "Edit Headline" : "New Headline"}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 space-y-1.5">
              <Label>Message</Label>
              <Input
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Breaking: Channel stream updated…"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as HeadlineType })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(TYPE_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Position</Label>
              <Select
                value={form.style.position}
                onValueChange={(v) => setForm({ ...form, style: { ...form.style, position: v as "top" | "bottom" } })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="top">Top of page</SelectItem>
                  <SelectItem value="bottom">Bottom of page</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Scroll speed (px/s): {form.style.speed}</Label>
              <input
                type="range" min={20} max={200} value={form.style.speed}
                onChange={(e) => setForm({ ...form, style: { ...form.style, speed: Number(e.target.value) } })}
                className="w-full accent-[var(--color-signal)]"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Font size (px): {form.style.fontSize}</Label>
              <input
                type="range" min={10} max={24} value={form.style.fontSize}
                onChange={(e) => setForm({ ...form, style: { ...form.style, fontSize: Number(e.target.value) } })}
                className="w-full accent-[var(--color-signal)]"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Text color</Label>
              <div className="flex items-center gap-2">
                <input type="color" value={form.style.color}
                  onChange={(e) => setForm({ ...form, style: { ...form.style, color: e.target.value } })}
                  className="h-10 w-16 rounded cursor-pointer border border-[var(--color-border)]"
                />
                <Input value={form.style.color}
                  onChange={(e) => setForm({ ...form, style: { ...form.style, color: e.target.value } })}
                  className="font-mono text-xs"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Background color</Label>
              <div className="flex items-center gap-2">
                <input type="color" value={form.style.backgroundColor}
                  onChange={(e) => setForm({ ...form, style: { ...form.style, backgroundColor: e.target.value } })}
                  className="h-10 w-16 rounded cursor-pointer border border-[var(--color-border)]"
                />
                <Input value={form.style.backgroundColor}
                  onChange={(e) => setForm({ ...form, style: { ...form.style, backgroundColor: e.target.value } })}
                  className="font-mono text-xs"
                />
              </div>
            </div>
            {/* Live preview */}
            <div className="sm:col-span-2 overflow-hidden rounded-lg" style={{ height: 32, background: form.style.backgroundColor }}>
              <div className="h-full flex items-center overflow-hidden whitespace-nowrap">
                <span style={{ color: form.style.color, fontSize: form.style.fontSize, fontFamily: "var(--font-sans)" }}>
                  {form.message || "Preview text will appear here…"}
                </span>
              </div>
            </div>
            <div className="sm:col-span-2 flex gap-2">
              <Button onClick={() => saveMutation.mutate()} disabled={!form.message || saveMutation.isPending}>
                {saveMutation.isPending ? "Saving…" : editingId ? "Update" : "Create"}
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {headlines.map((h) => (
          <Card key={h.id}>
            <CardContent className="flex items-center gap-4 py-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={h.type === "breaking_news" ? "live" : "muted"}>{TYPE_LABELS[h.type]}</Badge>
                  <Badge variant="outline">{h.style.position}</Badge>
                  <Badge variant="muted" className="font-mono text-xs">{h.style.speed}px/s</Badge>
                </div>
                <p className="mt-1 text-sm truncate">{h.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button onClick={() => toggleMutation.mutate({ id: h.id, isActive: !h.isActive })}>
                  {h.isActive
                    ? <ToggleRight className="h-6 w-6 text-[var(--color-signal)]" />
                    : <ToggleLeft className="h-6 w-6 text-[var(--color-muted)]" />}
                </button>
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => editHeadline(h)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost" size="icon" className="h-8 w-8 hover:text-[var(--color-danger)]"
                  onClick={() => confirm("Delete this headline?") && deleteMutation.mutate(h.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {headlines.length === 0 && (
          <p className="text-sm text-[var(--color-muted)] py-6 text-center">No headlines yet — create one above.</p>
        )}
      </div>
    </div>
  );
}
