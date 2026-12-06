import { NextResponse } from "next/server";
import { getCachedPublicActiveBuildings } from "@/lib/buyer/queries";
import {
  parseCoordinatesQuery,
  sortBuildingsByDistance,
} from "@/lib/geo/haversine";

export async function GET(request?: Request) {
  let coords = null;
  if (request) {
    const url = new URL(request.url);
    const parsedCoords = parseCoordinatesQuery(url.searchParams);
    if (!parsedCoords.ok) {
      return NextResponse.json({ error: parsedCoords.error }, { status: 400 });
    }
    coords = parsedCoords.coords;
  }

  const rows = await getCachedPublicActiveBuildings();

  if (coords) {
    return NextResponse.json({
      buildings: sortBuildingsByDistance(rows, coords),
    });
  }

  return NextResponse.json({ buildings: rows });
}
