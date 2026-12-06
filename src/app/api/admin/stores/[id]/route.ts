import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { buildings, stores } from "@/db/schema";
import { requirePlatformOrSuperAdmin } from "@/lib/auth/guards";
import { invalidateStorePublicCache } from "@/lib/cache/public-cache";
import { parseJsonBody, parseUuidParam } from "@/lib/http";
import { getStoreWithDetailsById } from "@/lib/stores/queries";
import { adminUpdateStoreSchema } from "@/lib/validators/stores";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePlatformOrSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const idParsed = parseUuidParam(id, "ID warung tidak valid");
  if (!idParsed.ok) return idParsed.response;

  const body = await parseJsonBody(
    request,
    adminUpdateStoreSchema,
    "Data moderasi warung tidak valid",
  );
  if (!body.ok) return body.response;

  const existing = await getStoreWithDetailsById(auth.db, id);
  if (!existing) {
    return NextResponse.json(
      { error: "Warung tidak ditemukan" },
      { status: 404 },
    );
  }

  if (body.data.isActive === true && !existing.seller.isActive) {
    return NextResponse.json(
      { error: "Akun penjual sedang nonaktif; aktifkan penjual terlebih dahulu" },
      { status: 400 },
    );
  }

  if (body.data.buildingId !== undefined) {
    const [targetBuilding] = await auth.db
      .select({ id: buildings.id })
      .from(buildings)
      .where(
        and(
          eq(buildings.id, body.data.buildingId),
          eq(buildings.isActive, true),
        ),
      )
      .limit(1);

    if (!targetBuilding) {
      return NextResponse.json(
        { error: "Gedung tujuan tidak ditemukan atau sedang nonaktif" },
        { status: 400 },
      );
    }
  }

  const updateFields: Partial<typeof stores.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (body.data.isActive !== undefined) {
    updateFields.isActive = body.data.isActive;
  }
  if (body.data.buildingId !== undefined) {
    updateFields.buildingId = body.data.buildingId;
  }

  await auth.db.update(stores).set(updateFields).where(eq(stores.id, id));

  invalidateStorePublicCache({
    storeId: id,
    buildingId: existing.buildingId,
  });
  if (
    body.data.buildingId !== undefined &&
    body.data.buildingId !== existing.buildingId
  ) {
    invalidateStorePublicCache({
      storeId: id,
      buildingId: body.data.buildingId,
    });
  }

  const store = await getStoreWithDetailsById(auth.db, id);
  return NextResponse.json({ store });
}
