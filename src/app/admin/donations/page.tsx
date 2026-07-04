"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useDonationMethods } from "@/lib/queries/donations";
import { Plus, Trash2, GripVertical, ToggleLeft, ToggleRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { DonationMethod, DonationMethodType } from "@/lib/types/donation";
import { toast } from "sonner";

const METHOD_LABELS: Record<DonationMethodType, string> = {
  binance: "Binance Pay",
  bybit: "Bybit",
  usdt_trc20: "USDT (TRC20)",
  usdt_erc20: "USDT (ERC20)",
  btc: "Bitcoin (BTC)",
  eth: "Ethereum (ETH)",
  paypal: "PayPal",
};

const EMPTY_FORM = {
  type: "usdt_trc20" as DonationMethodType,
  label: "",
  walletAddress: "",
  paypalLink: "",
  description: "",
  order: 0,
  isActive: true,
};

export default function AdminDonationsPage() {
  const qc = useQueryClient();
  const { data: methods = [] } = useDonationMethods();
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);

  const createMutation = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/donations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, order: methods.length }),
      });
      if (!r.ok) throw new Error(await r.text());
    },
    onSuccess: () => {
      toast.success("Donation method added — visible on the public /donate page immediately");
      setForm(EMPTY_FORM);
      setShowForm(false);
      qc.invalidateQueries({ queryKey: ["donation-methods"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      fetch(`/api/donations?id=${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["donation-methods"] }),
  });

  const isPayPal = form.type === "paypal";

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-[var(--font-display)]">Donations</h1>
          <p className="text-sm text-[var(--color-muted)]">
            Add crypto wallets and payment links — changes appear on <strong>/donate</strong> instantly
          </p>
        </div>
        <Button size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-4 w-4 mr-1.5" /> Add Method
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader><CardTitle>New Donation Method</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Payment Method</Label>
              <Select
                value={form.type}
                onValueChange={(v) => {
                  const type = v as DonationMethodType;
                  setForm({ ...form, type, label: METHOD_LABELS[type] });
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(METHOD_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Display Label</Label>
              <Input
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder={METHOD_LABELS[form.type]}
              />
            </div>

            {isPayPal ? (
              <div className="sm:col-span-2 space-y-1.5">
                <Label>PayPal.me / Donate Link</Label>
                <Input
                  value={form.paypalLink}
                  onChange={(e) => setForm({ ...form, paypalLink: e.target.value })}
                  placeholder="https://paypal.me/yourusername"
                />
              </div>
            ) : (
              <div className="sm:col-span-2 space-y-1.5">
                <Label>Wallet Address</Label>
                <Input
                  value={form.walletAddress}
                  onChange={(e) => setForm({ ...form, walletAddress: e.target.value })}
                  placeholder="Paste your wallet address…"
                  className="font-mono text-xs"
                />
                <p className="text-xs text-[var(--color-muted)]">
                  A QR code is auto-generated from this address on the public donation page.
                </p>
              </div>
            )}

            <div className="sm:col-span-2 space-y-1.5">
              <Label>Description (optional)</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Minimum 1 USDT · TRC20 network only"
              />
            </div>
            <div className="sm:col-span-2 flex gap-2">
              <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !form.label}>
                {createMutation.isPending ? "Saving…" : "Add"}
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {methods.map((m) => (
          <Card key={m.id}>
            <CardContent className="flex items-center gap-3 py-4">
              <GripVertical className="h-4 w-4 text-[var(--color-muted)] shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-sm">{m.label}</p>
                  <Badge variant={m.isActive ? "default" : "muted"}>{m.isActive ? "Visible" : "Hidden"}</Badge>
                </div>
                {m.walletAddress && (
                  <p className="text-xs font-mono text-[var(--color-muted)] truncate mt-0.5">{m.walletAddress}</p>
                )}
                {m.paypalLink && (
                  <p className="text-xs text-[var(--color-muted)] truncate mt-0.5">{m.paypalLink}</p>
                )}
                {m.description && <p className="text-xs text-[var(--color-muted)] mt-0.5">{m.description}</p>}
              </div>
              <button
                onClick={() => toggleMutation.mutate({ id: m.id, isActive: !m.isActive })}
                className="shrink-0"
              >
                {m.isActive
                  ? <ToggleRight className="h-6 w-6 text-[var(--color-signal)]" />
                  : <ToggleLeft className="h-6 w-6 text-[var(--color-muted)]" />}
              </button>
            </CardContent>
          </Card>
        ))}
        {methods.length === 0 && (
          <p className="sm:col-span-2 text-sm text-[var(--color-muted)] py-8 text-center">
            No donation methods yet. Add one above and it will appear on the public /donate page immediately.
          </p>
        )}
      </div>
    </div>
  );
}
