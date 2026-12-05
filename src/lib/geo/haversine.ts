export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface BuildingGeofenceEvaluation {
  distanceMeters: number;
  radiusMeters: number;
  withinRadius: boolean;
}

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineDistanceMeters(
  a: Coordinates,
  b: Coordinates,
): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return EARTH_RADIUS_METERS * c;
}

export function evaluateBuildingGeofence(
  buyer: Coordinates,
  building: { latitude: number; longitude: number; radiusMeters: number },
): BuildingGeofenceEvaluation {
  const rawDistance = haversineDistanceMeters(buyer, {
    latitude: building.latitude,
    longitude: building.longitude,
  });
  return {
    distanceMeters: Math.round(rawDistance),
    radiusMeters: building.radiusMeters,
    withinRadius: rawDistance <= building.radiusMeters,
  };
}

export function sortBuildingsByDistance<
  T extends {
    name: string;
    latitude: number;
    longitude: number;
    radiusMeters: number;
  },
>(
  buildings: T[],
  buyer: Coordinates,
): Array<T & { distanceMeters: number; withinRadius: boolean }> {
  return buildings
    .map((building) => {
      const geofence = evaluateBuildingGeofence(buyer, building);
      return {
        ...building,
        distanceMeters: geofence.distanceMeters,
        withinRadius: geofence.withinRadius,
      };
    })
    .sort((a, b) => {
      if (a.distanceMeters !== b.distanceMeters) {
        return a.distanceMeters - b.distanceMeters;
      }
      return a.name.localeCompare(b.name);
    });
}

export function parseCoordinatesQuery(
  searchParams: URLSearchParams,
): { ok: true; coords: Coordinates | null } | { ok: false; error: string } {
  const rawLat = searchParams.get("lat");
  const rawLng = searchParams.get("lng");

  if (rawLat === null && rawLng === null) {
    return { ok: true, coords: null };
  }

  const trimmedLat = rawLat?.trim() ?? "";
  const trimmedLng = rawLng?.trim() ?? "";

  if (!trimmedLat || !trimmedLng) {
    return {
      ok: false,
      error: "Parameter lat dan lng harus diisi berpasangan",
    };
  }

  const latitude = Number(trimmedLat);
  const longitude = Number(trimmedLng);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return {
      ok: false,
      error: "Koordinat GPS tidak valid",
    };
  }

  return { ok: true, coords: { latitude, longitude } };
}
