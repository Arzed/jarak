import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { buildings } from "@/db/schema";

export async function GET() {
  const db = await getDb();
  const rows = await db
    .select({
      id: buildings.id,
      name: buildings.name,
      slug: buildings.slug,
      address: buildings.address,
      radiusMeters: buildings.radiusMeters,
    })
    .from(buildings)
    .where(eq(buildings.isActive, true))
    .orderBy(asc(buildings.name));

  return NextResponse.json({ buildings: rows });
}
