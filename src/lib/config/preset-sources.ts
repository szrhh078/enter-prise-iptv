export interface PresetSource {
  name: string;
  url: string;
  format: "m3u" | "json";
  fallbackCategoryName: string;
  refreshInterval: "5m" | "15m" | "30m" | "1h" | "1d";
  description: string;
}

export const PRESET_SOURCES: PresetSource[] = [
  {
    name: "Bangla Channels",
    url: "https://raw.githubusercontent.com/szrhh078/fifa-iptv-links/master/data/bangla.m3u",
    format: "m3u", fallbackCategoryName: "Bangla", refreshInterval: "1h",
    description: "Bangladeshi TV channels",
  },
  {
    name: "General Channels",
    url: "https://raw.githubusercontent.com/szrhh078/fifa-iptv-links/master/data/channels.m3u",
    format: "m3u", fallbackCategoryName: "General", refreshInterval: "1h",
    description: "Mixed general-interest channels",
  },
  {
    name: "FIFA / Football",
    url: "https://raw.githubusercontent.com/szrhh078/fifa-iptv-links/master/data/fifa.m3u",
    format: "m3u", fallbackCategoryName: "Sports", refreshInterval: "5m",
    description: "Football & FIFA streams — refreshes every 5 min",
  },
  {
    name: "Sports",
    url: "https://raw.githubusercontent.com/szrhh078/fifa-iptv-links/master/data/sports.m3u",
    format: "m3u", fallbackCategoryName: "Sports", refreshInterval: "15m",
    description: "General sports channels",
  },
  {
    name: "Bangla Channels (JSON)",
    url: "https://raw.githubusercontent.com/szrhh078/fifa-iptv-links/master/data/bangla.json",
    format: "json", fallbackCategoryName: "Bangla", refreshInterval: "1h",
    description: "JSON mirror — fallback if M3U parse fails",
  },
  {
    name: "General Channels (JSON)",
    url: "https://raw.githubusercontent.com/szrhh078/fifa-iptv-links/master/data/channels.json",
    format: "json", fallbackCategoryName: "General", refreshInterval: "1h",
    description: "JSON mirror of general channels",
  },
  {
    name: "FIFA / Football (JSON)",
    url: "https://raw.githubusercontent.com/szrhh078/fifa-iptv-links/master/data/fifa.json",
    format: "json", fallbackCategoryName: "Sports", refreshInterval: "5m",
    description: "JSON mirror of football streams",
  },
  {
    name: "Sports (JSON)",
    url: "https://raw.githubusercontent.com/szrhh078/fifa-iptv-links/master/data/sports.json",
    format: "json", fallbackCategoryName: "Sports", refreshInterval: "15m",
    description: "JSON mirror of sports channels",
  },
];
