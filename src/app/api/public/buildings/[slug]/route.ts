import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  getPublicBuildingBySlug,
  listPublicBuildingStores,
} from "@/lib/buyer/queries";
import {
  evaluateBuildingGeofence,
  parseCoordinatesQuery,
} from "@/lib/geo/haversine";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const url = new URL(request.url);
  const parsedCoords = parseCoordinatesQuery(url.searchParams);
  if (!parsedCoords.ok) {
    return NextResponse.json({ error: parsedCoords.error }, { status: 400 });
  }

  const db = await getDb();
  const building = await getPublicBuildingBySlug(db, slug);
  if (!building) {
    return NextResponse.json(
      { error: "Building tidak ditemukan atau sedang nonaktif" },
      { status: 404 },
    );
  }

  const q = url.searchParams.get("q") ?? undefined;
  const buildingStores = await listPublicBuildingStores(db, building.id, { q });
  const geofence = parsedCoords.coords
    ? evaluateBuildingGeofence(parsedCoords.coords, building)
    : null;

  return NextResponse.json({
    building,
    stores: buildingStores,
    geofence,
  });
}
