import { NextResponse } from "next/server";
import { requirePlatformOrSuperAdmin } from "@/lib/auth/guards";
import { parseUuidParam } from "@/lib/http";
import { listStoresWithDetails } from "@/lib/stores/queries";

export async function GET(request: Request) {
  const auth = await requirePlatformOrSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const buildingIdParam = searchParams.get("buildingId") ?? undefined;
  if (buildingIdParam) {
    const idCheck = parseUuidParam(buildingIdParam, "ID Building tidak valid");
    if (!idCheck.ok) return idCheck.response;
  }

  const statusParam = searchParams.get("status");
  const status =
    statusParam === "active" || statusParam === "inactive"
      ? statusParam
      : undefined;
  const q = searchParams.get("q")?.trim() || undefined;

  const rows = await listStoresWithDetails(auth.db, {
    buildingId: buildingIdParam,
    status,
    q,
  });

  return NextResponse.json({ stores: rows });
}
