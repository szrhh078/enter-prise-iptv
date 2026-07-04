"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import Image from "next/image";
import { useActiveAds } from "@/lib/queries/ads";

export function FloatingAd() {
  const { data: ads } = useActiveAds("floating");
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const ad = ads?.[0];

  useEffect(() => {
    if (!ad || dismissed) return;
    const t = setTimeout(() => setVisible(true), 5000);
    return () => clearTimeout(t);
  }, [ad, dismissed]);

  if (!ad || dismissed) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, x: 80 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 80 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="fixed bottom-20 right-4 z-50 w-72 rounded-xl overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
        >
          <button
            onClick={() => { setVisible(false); setDismissed(true); }}
            className="absolute top-2 right-2 z-10 h-6 w-6 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
          >
            <X className="h-3 w-3" />
          </button>
          {ad.imageUrl && (
            <a href={ad.targetUrl ?? "#"} target="_blank" rel="noopener noreferrer">
              <Image src={ad.imageUrl} alt={ad.name} width={288} height={180} className="w-full h-auto" />
            </a>
          )}
          {ad.htmlContent && (
            <div className="p-3" dangerouslySetInnerHTML={{ __html: ad.htmlContent }} />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
