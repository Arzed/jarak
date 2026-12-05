import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { buildings } from "@/db/schema";
import { isUniqueViolation, requirePlatformOrSuperAdmin } from "@/lib/auth/guards";
import { parseJsonBody } from "@/lib/http";
import { updateBuildingSchema } from "@/lib/validators/buildings";

const uuidSchema = z.string().uuid("ID Building tidak valid");

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePlatformOrSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const idParsed = uuidSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json(
      { error: "ID Building tidak valid" },
      { status: 400 },
    );
  }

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
