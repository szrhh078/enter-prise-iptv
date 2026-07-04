"use client";

import { useFavoritesStore } from "@/lib/stores/favorites-store";
import Link from "next/link";
import Image from "next/image";
import { History } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function HistoryPage() {
  const { history } = useFavoritesStore();

  if (!history.length) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-3 text-[var(--color-muted)]">
        <History className="h-12 w-12 opacity-30" />
        <p className="text-lg font-medium">No watch history yet</p>
      </div>
    );
  }

  return (
    <div className="max-w-screen-xl mx-auto px-4 py-8 space-y-4">
      <h1 className="text-2xl font-bold font-[var(--font-display)]">Watch History</h1>
      <div className="space-y-2">
        {history.map((entry) => (
          <Link
            key={entry.id}
            href={`/watch/${entry.channelId}`}
            className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3 hover:border-[var(--color-signal)] transition-colors"
          >
            <div className="h-10 w-10 rounded-md bg-[var(--color-surface-2)] flex items-center justify-center shrink-0">
              {entry.channelLogoUrl ? (
                <Image src={entry.channelLogoUrl} alt={entry.channelName} width={40} height={40} className="h-full w-full object-contain" />
              ) : (
                <span className="text-sm font-bold text-[var(--color-muted)]">{entry.channelName.slice(0, 2).toUpperCase()}</span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{entry.channelName}</p>
              <p className="text-xs text-[var(--color-muted)]">{formatDistanceToNow(entry.watchedAt, { addSuffix: true })}</p>
            </div>
            <span className="text-xs text-[var(--color-muted)] font-mono shrink-0">
              {Math.round(entry.durationMs / 60000)}m
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
