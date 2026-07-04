"use client";

import Image from "next/image";
import { useActiveAds } from "@/lib/queries/ads";
import type { AdType } from "@/lib/types/ads";
import { useEffect } from "react";

function trackImpression(adId: string) {
  fetch(`/api/ads?id=${adId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event: "impression" }),
  }).catch(() => void 0);
}

interface AdBannerProps {
  type: AdType;
  className?: string;
}

export function AdBanner({ type, className }: AdBannerProps) {
  const { data: ads } = useActiveAds(type);
  const ad = ads?.[0];

  useEffect(() => {
    if (ad) trackImpression(ad.id);
  }, [ad?.id]);

  if (!ad) return null;

  if (ad.htmlContent) {
    return (
      <div
        className={className}
        dangerouslySetInnerHTML={{ __html: ad.htmlContent }}
      />
    );
  }

  if (ad.imageUrl) {
    return (
      <a
        href={ad.targetUrl ?? "#"}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        onClick={() =>
          fetch(`/api/ads?id=${ad.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ event: "click" }),
          })
        }
      >
        <Image
          src={ad.imageUrl}
          alt={ad.name}
          width={728}
          height={90}
          className="w-full h-auto object-cover"
        />
      </a>
    );
  }

  return null;
}
