import { NextResponse, type NextRequest } from "next/server";

/**
 * GET /api/search?q=... — integration point for a hosted search engine.
 * For catalogs comfortably under ~50k channels, prefer the client-side
 * Web Worker + Fuse.js path (lib/search/search-index.ts) and skip this
 * route entirely. Wire it up once TYPESENSE_HOST/MEILISEARCH_HOST are set:
 *
 *   const client = new Typesense.Client({ nodes: [{ host: ... }], apiKey: ... });
 *   const results = await client.collections('channels').documents().search({ q, query_by: 'name,category,country' });
 */
export async function GET(req: NextRequest) {
  const host = process.env.TYPESENSE_HOST || process.env.MEILISEARCH_HOST;
  if (!host) {
    return NextResponse.json(
      { error: "No hosted search engine configured — use client-side search for catalogs under ~50k channels." },
      { status: 501 }
    );
  }
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") ?? "";
  // TODO: forward `q` to Typesense/Meilisearch once credentials are provisioned.
  return NextResponse.json({ q, results: [], note: "Hosted search adapter not yet implemented — see file comments." });
}
