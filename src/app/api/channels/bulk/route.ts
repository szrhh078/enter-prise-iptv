import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { requireStaff, unauthorizedResponse } from "@/lib/auth/require-staff";

type BulkAction = "enable" | "disable" | "delete" | "set_category" | "set_engine";

/** POST /api/channels/bulk — bulk edit/enable/disable/delete for the admin channel table. */
export async function POST(req: NextRequest) {
  try {
    await requireStaff("admin");
  } catch {
    return unauthorizedResponse();
  }

  const { channelIds, action, payload } = (await req.json()) as {
    channelIds: string[];
    action: BulkAction;
    payload?: { categoryId?: string; categoryName?: string; engine?: string };
  };

  if (!channelIds?.length) return NextResponse.json({ error: "channelIds required" }, { status: 400 });

  const CHUNK = 450;
  let affected = 0;

  for (let i = 0; i < channelIds.length; i += CHUNK) {
    const chunk = channelIds.slice(i, i + CHUNK);
    const batch = adminDb.batch();

    for (const id of chunk) {
      const ref = adminDb.collection("channels").doc(id);
      switch (action) {
        case "enable":
          batch.update(ref, { status: "enabled", isAdminOverride: true, updatedAt: Date.now() });
          break;
        case "disable":
          batch.update(ref, { status: "disabled", isAdminOverride: true, updatedAt: Date.now() });
          break;
        case "delete":
          batch.delete(ref);
          break;
        case "set_category":
          batch.update(ref, {
            categoryId: payload?.categoryId,
            categoryName: payload?.categoryName,
            isAdminOverride: true,
            updatedAt: Date.now(),
          });
          break;
        case "set_engine":
          batch.update(ref, { playerEngineOverride: payload?.engine, updatedAt: Date.now() });
          break;
      }
      affected += 1;
    }
    await batch.commit();
  }

  return NextResponse.json({ success: true, affected });
}
