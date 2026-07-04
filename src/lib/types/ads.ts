export type AdType =
  | "header_banner"
  | "footer_banner"
  | "sidebar_banner"
  | "homepage_hero"
  | "popup"
  | "floating"
  | "marquee";

export interface Advertisement {
  id: string;
  name: string;
  type: AdType;
  imageUrl?: string;
  htmlContent?: string; // for marquee/custom HTML ads
  targetUrl?: string;
  priority: number; // higher = shown first when multiple ads compete for a slot
  frequency: {
    /** Max impressions per session for popups/floating ads */
    maxPerSession: number;
    /** Cooldown between repeat shows, in minutes */
    cooldownMinutes: number;
  };
  targeting: {
    countries: string[]; // empty = all countries
    devices: Array<"mobile" | "tablet" | "desktop">; // empty = all devices
  };
  schedule: {
    startDate: number; // epoch ms
    endDate: number | null; // null = no end
  };
  isActive: boolean;
  impressions: number;
  clicks: number;
  createdAt: number;
  updatedAt: number;
}
