"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowRightIcon,
  Building2Icon,
  LocateFixedIcon,
  MapPinOffIcon,
  NavigationIcon,
  StoreIcon,
} from "lucide-react";
import { formatDistanceMeters } from "@/lib/format";
import { useBuyerLocation } from "@/lib/geo/client-location";
import { sortBuildingsByDistance } from "@/lib/geo/haversine";
import type { PublicBuildingItem } from "@/components/buyer/buyer-types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";

type RankedBuildingItem = PublicBuildingItem & {
  distanceMeters: number;
  withinRadius: boolean;
};

export function BuildingDiscovery({
  buildings,
  demoEnabled,
}: {
  buildings: PublicBuildingItem[];
  demoEnabled: boolean;
}) {
  const { state, refreshGps, simulateLocation } = useBuyerLocation({
    demoEnabled,
    autoRequest: true,
  });

  const inRangeBuildings: RankedBuildingItem[] = useMemo(() => {
    if (state.status !== "ready") {
      return [];
    }
    return sortBuildingsByDistance(buildings, state.location).filter(
      (building) => building.withinRadius,
    );
  }, [buildings, state]);

  const isChecking = state.status === "idle" || state.status === "checking";
  const locationUnavailable =
    state.status === "denied" || state.status === "unavailable";

  return (
    <div className="flex flex-col gap-5">
      <section className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Pilih Lokasimu
          </h1>
          {state.status === "ready" && state.location.source === "demo" && (
            <Badge variant="secondary">Mode Demo</Badge>
          )}
        </div>
        {state.status === "ready" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-9 shrink-0"
            onClick={refreshGps}
          >
            <LocateFixedIcon data-icon="inline-start" />
            <span>Deteksi Ulang</span>
          </Button>
        )}
      </section>

      {isChecking && (
        <Alert>
          <Spinner />
          <AlertTitle>Mendeteksi Lokasi GPS</AlertTitle>
          <AlertDescription>
            Mencari lokasi dalam jangkauan dari posisi Anda saat ini.
          </AlertDescription>
        </Alert>
      )}

      {!isChecking && locationUnavailable && (
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MapPinOffIcon />
            </EmptyMedia>
            <EmptyTitle>Izinkan Akses Lokasi</EmptyTitle>
            <EmptyDescription>
              Aktifkan izin GPS untuk menampilkan lokasi yang berada dalam
              jangkauan Anda.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex flex-col items-center gap-3">
            <Button
              type="button"
              className="min-h-10"
              onClick={refreshGps}
            >
              <LocateFixedIcon data-icon="inline-start" />
              <span>Deteksi Lokasi</span>
            </Button>
            {demoEnabled && buildings.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {buildings.map((building) => (
                  <Button
                    key={building.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      simulateLocation(building.latitude, building.longitude)
                    }
                  >
                    <NavigationIcon data-icon="inline-start" />
                    <span>Simulasi: {building.name}</span>
                  </Button>
                ))}
              </div>
            )}
          </EmptyContent>
        </Empty>
      )}

      {!isChecking && state.status === "ready" && inRangeBuildings.length === 0 && (
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2Icon />
            </EmptyMedia>
            <EmptyTitle>
              {buildings.length === 0
                ? "Belum Ada Lokasi Aktif"
                : "Tidak Ada Lokasi dalam Jangkauan"}
            </EmptyTitle>
            <EmptyDescription>
              {buildings.length === 0
                ? "Belum ada lokasi yang aktif saat ini."
                : "Posisi Anda saat ini berada di luar area jangkauan lokasi yang tersedia."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex flex-col items-center gap-3">
            <Button
              type="button"
              variant="outline"
              className="min-h-10"
              onClick={refreshGps}
            >
              <LocateFixedIcon data-icon="inline-start" />
              <span>Deteksi Ulang Lokasi</span>
            </Button>
            {demoEnabled && buildings.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {buildings.map((building) => (
                  <Button
                    key={building.id}
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      simulateLocation(building.latitude, building.longitude)
                    }
                  >
                    <NavigationIcon data-icon="inline-start" />
                    <span>Simulasi: {building.name}</span>
                  </Button>
                ))}
              </div>
            )}
          </EmptyContent>
        </Empty>
      )}

      {!isChecking && inRangeBuildings.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {inRangeBuildings.map((building) => (
            <Card key={building.id}>
              <CardHeader>
                <CardTitle>{building.name}</CardTitle>
                <CardDescription>{building.address}</CardDescription>
                <CardAction>
                  <Badge variant="outline">
                    {formatDistanceMeters(building.distanceMeters)}
                  </Badge>
                </CardAction>
              </CardHeader>

              <CardContent className="mt-auto flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">
                    <StoreIcon data-icon="inline-start" />
                    <span>{building.activeStoreCount} Warung Aktif</span>
                  </Badge>
                </div>

                <Button asChild className="min-h-10 w-full">
                  <Link href={`/b/${building.slug}`}>
                    <span>Lihat Warung</span>
                    <ArrowRightIcon data-icon="inline-end" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
