import { eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { buildings, storeBuildings, stores } from "@/db/schema";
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

  const existingBuildingIds = new Set(existing.buildings.map((b) => b.id));

  if (body.data.buildingIds !== undefined) {
    const targetBuildings = await auth.db
      .select({ id: buildings.id, isActive: buildings.isActive })
      .from(buildings)
      .where(inArray(buildings.id, body.data.buildingIds));

    if (targetBuildings.length !== body.data.buildingIds.length) {
      return NextResponse.json(
        { error: "Salah satu gedung tujuan tidak ditemukan" },
        { status: 400 },
      );
    }

    const newlyAddedInactive = targetBuildings.some(
      (building) =>
        !building.isActive && !existingBuildingIds.has(building.id),
    );
    if (newlyAddedInactive) {
      return NextResponse.json(
        { error: "Gedung tujuan yang baru ditambahkan sedang nonaktif" },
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

  await auth.db.transaction(async (tx) => {
    await tx.update(stores).set(updateFields).where(eq(stores.id, id));

    if (body.data.buildingIds !== undefined) {
      await tx.delete(storeBuildings).where(eq(storeBuildings.storeId, id));
      await tx.insert(storeBuildings).values(
        body.data.buildingIds.map((buildingId) => ({
          storeId: id,
          buildingId,
        })),
      );
    }
  });

  const oldIds = existing.buildings.map((b) => b.id);
  const newIds = body.data.buildingIds ?? oldIds;
  invalidateStorePublicCache({
    storeId: id,
    buildingIds: Array.from(new Set([...oldIds, ...newIds])),
  });

  const store = await getStoreWithDetailsById(auth.db, id);
  return NextResponse.json({ store });
}
