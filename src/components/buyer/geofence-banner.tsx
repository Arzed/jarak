"use client";

import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  LocateFixedIcon,
  MapPinOffIcon,
  NavigationIcon,
  RotateCcwIcon,
} from "lucide-react";
import { formatDistanceMeters } from "@/lib/format";
import type { BuyerLocationState } from "@/lib/geo/client-location";
import { evaluateBuildingGeofence } from "@/lib/geo/haversine";
import type { PublicBuildingItem } from "@/components/buyer/buyer-types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function useBuildingGeofenceStatus(
  building: PublicBuildingItem,
  locationState: BuyerLocationState,
) {
  if (locationState.status !== "ready") {
    return {
      canOrder: false,
      geofence: null,
    };
  }

  const geofence = evaluateBuildingGeofence(locationState.location, building);
  return {
    canOrder: geofence.withinRadius,
    geofence,
  };
}

export function GeofenceBanner({
  building,
  locationState,
  demoEnabled,
  storeClosed = false,
  hideWhenInRange = false,
  compactInRange = false,
  onRefreshGps,
  onSimulateBuildingLocation,
}: {
  building: PublicBuildingItem;
  locationState: BuyerLocationState;
  demoEnabled: boolean;
  storeClosed?: boolean;
  hideWhenInRange?: boolean;
  compactInRange?: boolean;
  onRefreshGps: () => void;
  onSimulateBuildingLocation: () => void;
}) {
  const { geofence } = useBuildingGeofenceStatus(building, locationState);
  const isChecking =
    locationState.status === "idle" || locationState.status === "checking";

  const demoActionButton = demoEnabled && (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      className="min-h-9"
      onClick={onSimulateBuildingLocation}
    >
      <NavigationIcon data-icon="inline-start" />
      <span>Simulasikan Lokasi di Gedung Ini</span>
    </Button>
  );

  if (isChecking) {
    return (
      <Alert>
        <Spinner />
        <AlertTitle>Memeriksa Lokasi GPS</AlertTitle>
        <AlertDescription className="flex flex-col gap-3">
          <span>
            Izinkan akses lokasi untuk memverifikasi apakah Anda berada dalam
            radius {formatDistanceMeters(building.radiusMeters)} dari{" "}
            {building.name}.
          </span>
          {demoActionButton && (
            <div className="flex flex-wrap gap-2">{demoActionButton}</div>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  if (locationState.status === "ready" && geofence?.withinRadius) {
    if (hideWhenInRange) {
      return null;
    }
    const isDemo = locationState.location.source === "demo";
    if (compactInRange) {
      return (
        <div
          role="status"
          data-testid="geofence-in-range-compact"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-xs text-card-foreground"
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <CheckCircle2Icon className="size-3.5 shrink-0 text-primary" />
            <span className="truncate font-medium">
              Dalam Jangkauan {building.name}
            </span>
            {isDemo && (
              <Badge variant="secondary" className="text-[10px]">
                Simulasi
              </Badge>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onRefreshGps}
          >
            {isDemo ? (
              <RotateCcwIcon data-icon="inline-start" />
            ) : (
              <LocateFixedIcon data-icon="inline-start" />
            )}
            <span>{isDemo ? "Gunakan GPS Asli" : "Perbarui"}</span>
          </Button>
        </div>
      );
    }
    return (
      <Alert>
        <CheckCircle2Icon />
        <AlertTitle className="flex flex-wrap items-center gap-2">
          <span>Dalam Jangkauan {building.name}</span>
          {isDemo && <Badge variant="secondary">Mode Simulasi</Badge>}
        </AlertTitle>
        <AlertDescription className="flex flex-col gap-3">
          <span>
            Jarak Anda{" "}
            {formatDistanceMeters(geofence.distanceMeters)} (maksimal{" "}
            {formatDistanceMeters(building.radiusMeters)}).{" "}
            {storeClosed
              ? "Saat ini warung berstatus Tutup sehingga katalog dalam mode baca."
              : "Anda dapat memilih menu untuk membuat pesanan."}
          </span>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-9"
              onClick={onRefreshGps}
            >
              {isDemo ? (
                <RotateCcwIcon data-icon="inline-start" />
              ) : (
                <LocateFixedIcon data-icon="inline-start" />
              )}
              <span>{isDemo ? "Gunakan GPS Asli" : "Periksa Ulang Lokasi"}</span>
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  if (locationState.status === "ready" && geofence && !geofence.withinRadius) {
    return (
      <Alert variant="destructive">
        <AlertTriangleIcon />
        <AlertTitle>Di Luar Jangkauan Pemesanan (Mode Baca)</AlertTitle>
        <AlertDescription className="flex flex-col gap-3">
          <span>
            Jarak Anda sekitar {formatDistanceMeters(geofence.distanceMeters)}{" "}
            dari {building.name}, melebihi radius pengantaran{" "}
            {formatDistanceMeters(building.radiusMeters)}. Anda tetap dapat
            melihat katalog dalam mode baca tanpa membuat pesanan.
          </span>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-9"
              onClick={onRefreshGps}
            >
              <LocateFixedIcon data-icon="inline-start" />
              <span>Periksa Ulang Lokasi</span>
            </Button>
            {demoActionButton}
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert variant="destructive">
      <MapPinOffIcon />
      <AlertTitle>Lokasi Tidak Aktif (Mode Baca)</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <span>
          {locationState.status === "denied" ||
          locationState.status === "unavailable"
            ? locationState.message
            : "Lokasi GPS diperlukan untuk memesan."}
        </span>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-9"
            onClick={onRefreshGps}
          >
            <LocateFixedIcon data-icon="inline-start" />
            <span>Periksa Ulang Lokasi</span>
          </Button>
          {demoActionButton}
        </div>
      </AlertDescription>
    </Alert>
  );
}
