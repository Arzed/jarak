import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { buildings } from "@/db/schema";
import { isUniqueViolation, requirePlatformOrSuperAdmin } from "@/lib/auth/guards";
import { invalidateBuildingPublicCache } from "@/lib/cache/public-cache";
import { parseJsonBody, parseUuidParam } from "@/lib/http";
import { updateBuildingSchema } from "@/lib/validators/buildings";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePlatformOrSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const idParsed = parseUuidParam(id, "ID Building tidak valid");
  if (!idParsed.ok) return idParsed.response;

  const body = await parseJsonBody(
    request,
    updateBuildingSchema,
    "Data pembaruan Building tidak valid",
  );
  if (!body.ok) return body.response;

  const updateFields: Partial<typeof buildings.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (body.data.name !== undefined) updateFields.name = body.data.name;
  if (body.data.slug !== undefined) updateFields.slug = body.data.slug;
  if (body.data.address !== undefined) updateFields.address = body.data.address;
  if (body.data.latitude !== undefined) {
    updateFields.latitude = body.data.latitude;
  }
  if (body.data.longitude !== undefined) {
    updateFields.longitude = body.data.longitude;
  }
  if (body.data.radiusMeters !== undefined) {
    updateFields.radiusMeters = body.data.radiusMeters;
  }
  if (body.data.isActive !== undefined) {
    updateFields.isActive = body.data.isActive;
  }

  try {
    const [existing] = await auth.db
      .select({ slug: buildings.slug })
      .from(buildings)
      .where(eq(buildings.id, id))
      .limit(1);

    const [updated] = await auth.db
      .update(buildings)
      .set(updateFields)
      .where(eq(buildings.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Building tidak ditemukan" },
        { status: 404 },
      );
    }

    invalidateBuildingPublicCache(
      existing ? [existing.slug, updated.slug] : [updated.slug],
    );
    return NextResponse.json({ building: updated });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json(
        { error: "Slug Building sudah digunakan" },
        { status: 409 },
      );
    }
    throw err;
  }
}
