import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { buildings, stores } from "@/db/schema";
import { requirePlatformOrSuperAdmin } from "@/lib/auth/guards";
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
  const idParsed = parseUuidParam(id, "ID Store tidak valid");
  if (!idParsed.ok) return idParsed.response;

  const body = await parseJsonBody(
    request,
    adminUpdateStoreSchema,
    "Data moderasi Store tidak valid",
  );
  if (!body.ok) return body.response;

  if (body.data.buildingId !== undefined) {
    const [targetBuilding] = await auth.db
      .select({ id: buildings.id })
      .from(buildings)
      .where(eq(buildings.id, body.data.buildingId))
      .limit(1);

    if (!targetBuilding) {
      return NextResponse.json(
        { error: "Building tujuan tidak ditemukan" },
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

  const [updated] = await auth.db
    .update(stores)
    .set(updateFields)
    .where(eq(stores.id, id))
    .returning({ id: stores.id });

  if (!updated) {
    return NextResponse.json(
      { error: "Store tidak ditemukan" },
      { status: 404 },
    );
  }

  const store = await getStoreWithDetailsById(auth.db, updated.id);
  return NextResponse.json({ store });
}
