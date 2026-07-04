import { NextResponse, type NextRequest } from "next/server";
import { runHealthCheckPage } from "@/lib/monitor/stream-checker";

/**
 * GET /api/monitor/health-check?cursor=... — one page of the sweep.
 * A 100,000+ channel catalog can't be probed in a single serverless
 * invocation, so this is designed to be called repeatedly (by a Cloud
 * Function loop, or a Vercel Cron + self-rescheduling pattern) until
 * `nextCursor` comes back null, then the sweep restarts from the top on
 * the next scheduled trigger.
 */
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const cursor = searchParams.get("cursor") ?? undefined;
  const pageSize = Number(searchParams.get("pageSize") ?? 200);

  const result = await runHealthCheckPage({ cursorAfterId: cursor, pageSize });
  return NextResponse.json(result);
}
