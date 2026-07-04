"use client";

import { useActiveHeadlines } from "@/lib/queries/headlines";
import type { Headline } from "@/lib/types/headline";

function TickerTrack({ headline, speed }: { headline: Headline; speed: number }) {
  // Duplicate content so the ticker seams invisibly as it loops
  const msg = `${headline.message}   •   `;
  const doubledMsg = msg + msg;
  const pxPerSec = headline.style.speed ?? speed;
  const duration = Math.max(8, doubledMsg.length * (60 / pxPerSec));

  return (
    <div
      className="flex overflow-hidden whitespace-nowrap w-full"
      style={{
        backgroundColor: headline.style.backgroundColor,
        color: headline.style.color,
        fontSize: headline.style.fontSize,
      }}
    >
      <span
        className="ticker-track inline-block"
        style={{ animationDuration: `${duration}s` }}
      >
        {doubledMsg}
      </span>
    </div>
  );
}

/** Live dot shown before "BREAKING" headlines */
function LiveBadge() {
  return (
    <span className="flex items-center gap-1.5 shrink-0 px-2 text-xs font-bold text-[var(--color-live)] bg-[#3a2a05]">
      <span className="signal-dot h-1.5 w-1.5 rounded-full bg-[var(--color-live)]" />
      LIVE
    </span>
  );
}

export function HeadlineTicker() {
  const { data: headlines } = useActiveHeadlines();
  const top = headlines?.filter((h) => h.style.position === "top") ?? [];
  const bottom = headlines?.filter((h) => h.style.position === "bottom") ?? [];

  return (
    <>
      {top.length > 0 && (
        <div className="sticky top-0 z-50 flex h-8 items-center border-b border-[var(--color-border)] overflow-hidden">
          {top[0]?.type === "breaking_news" && <LiveBadge />}
          <TickerTrack headline={top[0]!} speed={80} />
        </div>
      )}
      {bottom.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-50 flex h-8 items-center border-t border-[var(--color-border)] overflow-hidden">
          <TickerTrack headline={bottom[0]!} speed={80} />
        </div>
      )}
    </>
  );
}
