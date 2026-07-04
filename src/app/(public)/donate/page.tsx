"use client";

import { useDonationMethods } from "@/lib/queries/donations";
import { QRCodeSVG } from "qrcode.react";
import Image from "next/image";
import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import type { DonationMethodType } from "@/lib/types/donation";

const METHOD_ICONS: Record<DonationMethodType, string> = {
  binance: "₿",
  bybit: "Ξ",
  usdt_trc20: "₮",
  usdt_erc20: "₮",
  btc: "₿",
  eth: "Ξ",
  paypal: "P",
};

const METHOD_COLORS: Record<DonationMethodType, string> = {
  binance: "#F3BA2F",
  bybit: "#F7931A",
  usdt_trc20: "#26A17B",
  usdt_erc20: "#627EEA",
  btc: "#F7931A",
  eth: "#627EEA",
  paypal: "#0070E0",
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Button variant="outline" size="icon" className="shrink-0" onClick={handleCopy}>
      {copied ? <Check className="h-4 w-4 text-[var(--color-signal)]" /> : <Copy className="h-4 w-4" />}
    </Button>
  );
}

export default function DonatePage() {
  const { data: methods, isLoading } = useDonationMethods();

  return (
    <div className="max-w-screen-md mx-auto px-4 py-12 space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold font-[var(--font-display)]">Support the Platform</h1>
        <p className="text-[var(--color-muted)]">
          Your donation keeps the servers running and the channels flowing. Every bit helps. ❤️
        </p>
      </div>

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-64 rounded-xl" />)}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {methods?.map((method) => (
          <Card key={method.id} className="overflow-hidden">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-full text-xl font-bold"
                  style={{ background: `${METHOD_COLORS[method.type]}22`, color: METHOD_COLORS[method.type] }}
                >
                  {METHOD_ICONS[method.type]}
                </span>
                <div>
                  <CardTitle>{method.label}</CardTitle>
                  {method.description && <CardDescription>{method.description}</CardDescription>}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* QR code */}
              {method.walletAddress && (
                <div className="flex justify-center p-4 bg-white rounded-lg">
                  <QRCodeSVG
                    value={method.walletAddress}
                    size={140}
                    bgColor="#ffffff"
                    fgColor="#000000"
                  />
                </div>
              )}
              {method.qrCodeUrl && !method.walletAddress && (
                <div className="flex justify-center p-2 bg-white rounded-lg">
                  <Image src={method.qrCodeUrl} alt={`${method.label} QR`} width={160} height={160} className="object-contain" />
                </div>
              )}

              {/* Wallet address */}
              {method.walletAddress && (
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded bg-[var(--color-surface-2)] px-3 py-2 text-xs font-mono text-[var(--color-text)]">
                    {method.walletAddress}
                  </code>
                  <CopyButton text={method.walletAddress} />
                </div>
              )}

              {/* PayPal link */}
              {method.paypalLink && (
                <a href={method.paypalLink} target="_blank" rel="noopener noreferrer">
                  <Button className="w-full" style={{ background: METHOD_COLORS.paypal }}>
                    Donate via PayPal
                  </Button>
                </a>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
