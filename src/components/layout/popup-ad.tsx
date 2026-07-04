"use client";

import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { useActiveAds } from "@/lib/queries/ads";
import { useUIStore } from "@/lib/stores/ui-store";
import { Button } from "@/components/ui/button";
import Image from "next/image";

export function PopupAd() {
  const { data: ads } = useActiveAds("popup");
  const { activePopupAdId, dismissedPopupIds, showPopupAd, dismissPopupAd } = useUIStore();
  const ad = ads?.[0];

  useEffect(() => {
    if (!ad) return;
    const delay = setTimeout(() => showPopupAd(ad.id), 3000);
    return () => clearTimeout(delay);
  }, [ad, showPopupAd]);

  const isVisible = ad && activePopupAdId === ad.id && !dismissedPopupIds.has(ad.id);

  return (
    <AnimatePresence>
      {isVisible && ad && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60"
        >
          <div className="relative max-w-lg w-full rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] overflow-hidden">
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-2 right-2 z-10"
              onClick={() => dismissPopupAd(ad.id)}
            >
              <X className="h-4 w-4" />
            </Button>
            {ad.imageUrl && (
              <a href={ad.targetUrl ?? "#"} target="_blank" rel="noopener noreferrer">
                <Image src={ad.imageUrl} alt={ad.name} width={600} height={400} className="w-full h-auto" />
              </a>
            )}
            {ad.htmlContent && (
              <div dangerouslySetInnerHTML={{ __html: ad.htmlContent }} className="p-4" />
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
