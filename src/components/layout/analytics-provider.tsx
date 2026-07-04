"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getFirebaseAnalytics, track } from "@/lib/firebase/client";

/**
 * Drop this inside <Providers> (or the root layout).
 * On every client-side navigation it fires a `screen_view` event so Firebase
 * Analytics sees page-by-page engagement data in the Google Analytics dashboard
 * linked to measurementId G-KG6YT188G9.
 */
export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Boot analytics once on mount
  useEffect(() => {
    getFirebaseAnalytics().catch(() => void 0);
  }, []);

  // Log a screen_view on every navigation change
  useEffect(() => {
    track("screen_view", {
      firebase_screen: pathname,
      firebase_screen_class: "NextPage",
    });
  }, [pathname]);

  return <>{children}</>;
}
