# IPTV Enterprise Platform

Production-ready enterprise IPTV streaming platform built with **Next.js 16 App Router**, Firebase, and a 4-engine player stack. Designed for 100,000+ channels with automatic M3U import, multi-source failover, stream health monitoring, a full admin control room, PWA support, and Vercel/Firebase deployment.

---

## Feature Highlights

| Category | Features |
|---|---|
| **Player** | HLS.js · Shaka Player · Video.js · Native HTML5 — 4-tier failover, no page refresh |
| **Sources** | Primary + 5 backups per channel, health scoring, auto-failover, retry backoff |
| **Import** | M3U + JSON playlist import, scheduled auto-refresh (5 min → daily), dedup |
| **Monitoring** | Offline / slow / geo-blocked / expired / broken-manifest detection, uptime % |
| **Admin** | Channel CRUD + bulk actions, source testing, playlists, headlines, ads, donations, roles |
| **Search** | Fuzzy search via Fuse.js Web Worker (swap for Typesense/Meilisearch at 100k+) |
| **Ads** | Header · Footer · Sidebar · Hero · Popup · Floating · Marquee — schedule + targeting |
| **Donations** | BTC · ETH · USDT TRC20/ERC20 · Binance · Bybit · PayPal — QR auto-generated |
| **PWA** | Installable on Android / iOS / Desktop, offline channel catalog, logo cache |
| **Security** | Firebase Auth · Role hierarchy · HttpOnly session cookies · SSRF-protected proxy |

---

## Quick Start

### Prerequisites

- Node.js ≥ 20
- A Firebase project (Spark or Blaze plan — Blaze required for Cloud Functions + scheduled jobs)
- A Vercel account (for hosting + Cron Jobs)

### 1 — Clone & install

```bash
git clone https://github.com/your-org/iptv-enterprise
cd iptv-enterprise
npm install
```

### 2 — Configure Firebase

1. Go to [Firebase Console](https://console.firebase.google.com) → New Project
2. Enable **Authentication** → Email/Password sign-in
3. Enable **Firestore** (production mode)
4. Enable **Storage**
5. Create a **Service Account**: Project Settings → Service accounts → Generate new private key

### 3 — Environment variables

Copy `.env.example` to `.env.local` and fill in every value:

```bash
cp .env.example .env.local
```

Key variables:

```env
# Firebase client (safe to expose)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

# Firebase Admin (server only — never commit)
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."
FIREBASE_STORAGE_BUCKET=

# Security
SESSION_COOKIE_NAME=__iptv_session
CRON_SECRET=your-long-random-secret

# Stream proxy (enable for channels with strict CORS)
NEXT_PUBLIC_USE_PROXY=true
```

### 4 — Seed the database

```bash
# Create your first super admin account
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=StrongPass123! npx tsx scripts/seed-super-admin.ts

# Seed default categories (Sports, Bangla, News, etc.)
npx tsx scripts/seed-categories.ts

# Register pre-configured M3U/JSON playlist sources
npx tsx scripts/seed-playlists.ts
```

### 5 — Deploy Firestore rules & indexes

```bash
npm install -g firebase-tools
firebase login
firebase use your-project-id
firebase deploy --only firestore:rules,firestore:indexes,storage
```

### 6 — Run locally

```bash
npm run dev
# App: http://localhost:3000
# Admin: http://localhost:3000/admin/login
```

---

## Deployment

### Option A — Vercel (Recommended)

Vercel gives you automatic HTTPS (TLS via Let's Encrypt), global CDN, and native Cron Jobs — the easiest path to production.

1. Push to GitHub
2. Import the repo in [Vercel Dashboard](https://vercel.com/new)
3. Add all `.env.local` values as **Environment Variables** in Vercel
4. Deploy

**Cron Jobs** are pre-configured in `vercel.json`:
- `/api/playlists/sync` — runs every 5 minutes (refreshes due M3U sources)
- `/api/monitor/health-check` — runs every 10 minutes (probes stream sources)

Both routes authenticate with `Authorization: Bearer $CRON_SECRET`.

**Custom domain + HTTPS:**
- Add your domain in Vercel Dashboard → Domains
- Vercel automatically provisions and renews a Let's Encrypt TLS certificate
- HSTS is configured in `vercel.json` (`max-age=63072000; includeSubDomains; preload`)

### Option B — Firebase Hosting + Cloud Functions

```bash
# Build the Next.js app
npm run build

# Deploy functions (analytics rollup + scheduled playlist sync)
cd functions && npm install && npm run build && cd ..
firebase deploy --only hosting,functions
```

> **Note:** Firebase Hosting has limited Next.js App Router support. For full App Router + Server Components + Route Handlers, Vercel is strongly recommended.

### Option C — Cloudflare Pages + Workers

1. Connect your GitHub repo to Cloudflare Pages
2. Build command: `npm run build`
3. Output directory: `.next`
4. Add environment variables in the Cloudflare dashboard
5. The `/api/proxy` edge route runs natively on Cloudflare's global network

**Cloudflare provides:**
- Automatic HTTPS with free TLS certificates
- Global CDN for logos and static assets
- DDoS protection at the network edge
- Cloudflare Cron Triggers for scheduled jobs (replace Vercel Cron)

---

## Importing Your Playlists

After deployment, log into the admin panel at `/admin/login` and go to **Playlists & Import**.

The following sources are pre-registered and available as one-click imports:

| Name | Format | Auto-refresh |
|---|---|---|
| Bangla Channels | M3U | Hourly |
| General Channels | M3U | Hourly |
| FIFA / Football | M3U | Every 5 min |
| Sports | M3U | Every 15 min |
| Bangla Channels (JSON) | JSON | Hourly |
| General Channels (JSON) | JSON | Hourly |
| FIFA / Football (JSON) | JSON | Every 5 min |
| Sports (JSON) | JSON | Every 15 min |

Click **Sync Now** on any source for an immediate import, or wait for the scheduled cron job.

**Admin overrides are never overwritten** — any channel you manually edit in the admin panel gets `isAdminOverride: true`, which protects it from being reverted by future M3U refreshes.

---

## Architecture Overview

```
src/
├── app/
│   ├── (public)/          # Viewer-facing pages (home, watch, search, donate…)
│   ├── admin/             # Staff control room (channels, playlists, analytics…)
│   └── api/               # Route Handlers (REST endpoints + cron targets)
│       ├── proxy/         # Edge CORS proxy (SSRF-protected)
│       ├── channels/      # CRUD + bulk operations
│       ├── playlists/     # Import / export / sync / merge
│       ├── monitor/       # Stream health-check sweep
│       ├── analytics/     # Event beacon + daily rollup
│       └── auth/session/  # HttpOnly session cookie exchange
├── lib/
│   ├── player/            # FailoverManager + 4 engine adapters
│   ├── m3u/               # M3U & JSON parser, importer, exporter, scheduler
│   ├── monitor/           # Stream prober + health scoring
│   ├── search/            # Fuse.js Web Worker fuzzy search
│   ├── cache/             # IndexedDB offline catalog cache
│   ├── stores/            # Zustand (player, favorites, ui, admin)
│   ├── queries/           # TanStack Query hooks (Firestore reads)
│   ├── firebase/          # Client SDK + Admin SDK initializers
│   ├── auth/              # RBAC helpers + server-side route guard
│   └── config/            # Preset M3U/JSON source list
├── components/
│   ├── player/            # VideoPlayer (owns FailoverManager ref)
│   ├── channels/          # ChannelCard + Virtuoso ChannelGrid
│   ├── layout/            # Navbar, HeadlineTicker, AdBanner, PopupAd
│   ├── search/            # SearchBar (debounced, Web Worker backed)
│   ├── ads/               # FloatingAd
│   ├── admin/             # AdminSidebar
│   └── ui/                # Button, Card, Badge, Input, Select, Table…
functions/
└── src/index.ts           # Cloud Functions: analytics rollup, playlist sync, denormalization
scripts/
├── seed-super-admin.ts    # One-time: creates first admin user
├── seed-categories.ts     # One-time: seeds default categories
└── seed-playlists.ts      # One-time: registers preset M3U/JSON sources
```

---

## Player Engine Guide

| Engine | Best for | DRM | DASH |
|---|---|---|---|
| **HLS.js** (default) | Standard HLS streams, broadest compatibility | ✗ | ✗ |
| **Native HTML5** | Safari / iOS (native HLS), progressive MP4 | FairPlay (Safari) | ✗ |
| **Video.js** | Channels using VHS plugins or custom skins | ✗ | ✓ |
| **Shaka Player** | DASH streams, Widevine/PlayReady DRM channels | ✓ | ✓ |

Override the engine globally in **Admin → Settings**, per channel in the channel edit page, or per source URL in the source row.

---

## Scaling Beyond 100k Channels

| Concern | Solution |
|---|---|
| Firestore reads at 100k+ docs | Cursor pagination (already implemented) — never `offset` queries |
| Full-text search | Set `TYPESENSE_HOST` / `MEILISEARCH_HOST` env vars; the `/api/search` route forwards queries |
| Health-check sweep time | `runHealthCheckPage` is cursor-paginated; run multiple cron invocations in parallel per region |
| Analytics event volume | Raw events are append-only; Cloud Function rolls up daily — dashboard never scans raw |
| M3U import batch size | Batched at 450 writes (< Firestore 500-op limit); run multiple workers for very large files |

---

## HTTPS / TLS Certificate Setup

**Vercel**: Automatic. Every deployment and custom domain gets a free Let's Encrypt certificate, auto-renewed. No configuration required.

**Cloudflare**: Enable "Full (strict)" SSL mode in Cloudflare dashboard. Cloudflare issues a free certificate for your domain and also establishes a separate certificate between Cloudflare and your origin server.

**Firebase Hosting**: Automatic certificate provisioned within minutes of adding a custom domain.

Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `HSTS`, `Referrer-Policy`, `Permissions-Policy`) are already configured in `vercel.json`.

---

## Scripts Reference

```bash
npm run dev              # Start development server
npm run build            # Production build
npm run typecheck        # TypeScript check (no emit)
npm run seed             # Alias for seed-playlists
npm run import:m3u       # Custom M3U import (see scripts/import-m3u.ts)
npm run health-check     # Manual health check sweep

npx tsx scripts/seed-super-admin.ts    # Create super admin
npx tsx scripts/seed-categories.ts    # Seed categories
npx tsx scripts/seed-playlists.ts     # Register preset sources
```

---

## License

MIT — use freely for personal and commercial projects.
