export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME ?? "IPTV Enterprise";

export const CHANNEL_PAGE_SIZE = 60; // page size for the public catalog (paired with virtuoso infinite scroll)
export const ADMIN_TABLE_PAGE_SIZE = 50;

export const HEALTH_STATUS_LABELS: Record<string, string> = {
  online: "Online",
  offline: "Offline",
  slow: "Slow",
  geo_blocked: "Geo-blocked",
  expired: "Expired",
  broken_manifest: "Broken manifest",
  unknown: "Unchecked",
};

export const HEALTH_STATUS_COLOR: Record<string, string> = {
  online: "var(--color-signal)",
  offline: "var(--color-danger)",
  slow: "var(--color-live)",
  geo_blocked: "var(--color-danger)",
  expired: "var(--color-danger)",
  broken_manifest: "var(--color-live)",
  unknown: "var(--color-muted)",
};

export const COUNTRY_NAMES: Record<string, string> = {
  US: "United States", GB: "United Kingdom", CA: "Canada", DE: "Germany",
  FR: "France", IN: "India", BD: "Bangladesh", AE: "UAE", PK: "Pakistan",
  BR: "Brazil", ES: "Spain", IT: "Italy", UN: "Unknown",
};
