import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { NextResponse } from "next/server";
import { buildings } from "@/db/schema";
import { isUniqueViolation, requirePlatformOrSuperAdmin } from "@/lib/auth/guards";
import { invalidateBuildingPublicCache } from "@/lib/cache/public-cache";
import { parseJsonBody } from "@/lib/http";
import { createBuildingSchema } from "@/lib/validators/buildings";

export async function GET(request: Request) {
  const auth = await requirePlatformOrSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status");
  const qParam = searchParams.get("q")?.trim();

  const conditions: SQL[] = [];
  if (statusParam === "active") {
    conditions.push(eq(buildings.isActive, true));
  } else if (statusParam === "inactive") {
    conditions.push(eq(buildings.isActive, false));
  }

  if (qParam) {
    const pattern = `%${qParam}%`;
    const searchCond = or(
      ilike(buildings.name, pattern),
      ilike(buildings.slug, pattern),
      ilike(buildings.address, pattern),
    );
    if (searchCond) conditions.push(searchCond);
  }

  const rows = await auth.db
    .select()
    .from(buildings)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(buildings.createdAt));

  return NextResponse.json({ buildings: rows });
}

export async function POST(request: Request) {
  const auth = await requirePlatformOrSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(
    request,
    createBuildingSchema,
    "Data Building tidak valid",
  );
  if (!body.ok) return body.response;

  try {
    const [created] = await auth.db
      .insert(buildings)
      .values({
        name: body.data.name,
        slug: body.data.slug,
        address: body.data.address,
        latitude: body.data.latitude,
        longitude: body.data.longitude,
        radiusMeters: body.data.radiusMeters,
        isActive: body.data.isActive,
      })
      .returning();

    invalidateBuildingPublicCache(created.slug);
    return NextResponse.json({ building: created }, { status: 201 });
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
