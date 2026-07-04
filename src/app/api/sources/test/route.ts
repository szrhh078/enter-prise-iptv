import { NextResponse, type NextRequest } from "next/server";
import { requireStaff, unauthorizedResponse } from "@/lib/auth/require-staff";
import { probeSource } from "@/lib/monitor/stream-checker";
import { detectStreamFormat } from "@/lib/m3u/parser";
import type { ChannelSource } from "@/lib/types/channel";
import { initialHealth } from "@/lib/player/health-scoring";

/** POST /api/sources/test — on-demand single-source probe, used by the admin "Test" button. */
export async function POST(req: NextRequest) {
  try {
    await requireStaff("editor");
  } catch {
    return unauthorizedResponse();
  }

  const { url, headers } = (await req.json()) as { url: string; headers?: Record<string, string> };
  if (!url) return NextResponse.json({ error: "url required" }, { status: 400 });

  const tempSource: ChannelSource = {
    id: "test",
    priority: 0,
    url,
    format: detectStreamFormat(url),
    addedBy: "admin",
    isAdminOverride: false,
    health: initialHealth(),
    headers,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const result = await probeSource(tempSource);
  return NextResponse.json({ result, detectedFormat: tempSource.format });
}
