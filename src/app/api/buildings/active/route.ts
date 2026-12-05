import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { listPublicActiveBuildings } from "@/lib/buyer/queries";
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

  const db = await getDb();
  const rows = await listPublicActiveBuildings(db);

  if (coords) {
    return NextResponse.json({
      buildings: sortBuildingsByDistance(rows, coords),
    });
  }

  return NextResponse.json({ buildings: rows });
}
