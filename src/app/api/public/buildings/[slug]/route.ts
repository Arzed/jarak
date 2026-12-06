import { NextResponse } from "next/server";
import {
  getCachedPublicBuildingBySlug,
  getCachedPublicBuildingStores,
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

  const building = await getCachedPublicBuildingBySlug(slug);
  if (!building) {
    return NextResponse.json(
      { error: "Building tidak ditemukan atau sedang nonaktif" },
      { status: 404 },
    );
  }

  const q = url.searchParams.get("q") ?? undefined;
  const buildingStores = await getCachedPublicBuildingStores(building.id, {
    q,
  });
  const geofence = parsedCoords.coords
    ? evaluateBuildingGeofence(parsedCoords.coords, building)
    : null;

  return NextResponse.json({
    building,
    stores: buildingStores,
    geofence,
  });
}
