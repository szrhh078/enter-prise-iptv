import type { NextConfig } from "next";

/**
 * Next.js 16 App Router configuration.
 * - Typed routes + React Compiler are enabled for safety/perf at scale.
 * - Remote patterns whitelist channel logo CDNs (configure per deployment).
 * - `serverExternalPackages` keeps firebase-admin out of the client bundle.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  typedRoutes: true,
  experimental: {
    reactCompiler: true,
    optimizePackageImports: [
      "lucide-react",
      "@tanstack/react-query",
      "framer-motion",
      "recharts",
    ],
  },
  serverExternalPackages: ["firebase-admin", "shaka-player"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" }, // channel logos come from arbitrary providers
    ],
    minimumCacheTTL: 86400,
  },
  async headers() {
    return [
      {
        // Allow HLS/DASH manifests & segments to be fetched cross-origin by the player.
        source: "/api/proxy/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
  webpack: (config) => {
    // shaka-player / video.js ship CJS builds that need this fallback in edge bundles
    config.resolve.fallback = { ...config.resolve.fallback, fs: false };
    return config;
  },
};

export default nextConfig;
