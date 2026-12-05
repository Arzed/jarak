"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRightIcon,
  Building2Icon,
  HistoryIcon,
  LocateFixedIcon,
  MapPinIcon,
  NavigationIcon,
  SearchIcon,
  StoreIcon,
} from "lucide-react";
import { useBuyerOrderHistory } from "@/lib/buyer/order-history";
import { formatDistanceMeters, formatRupiah } from "@/lib/format";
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
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";

type RankedBuildingItem = PublicBuildingItem & {
  distanceMeters?: number;
  withinRadius?: boolean;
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
  const orderHistory = useBuyerOrderHistory();
  const [searchQuery, setSearchQuery] = useState("");

  const rankedBuildings: RankedBuildingItem[] = useMemo(() => {
    if (state.status !== "ready") {
      return buildings;
    }
    return sortBuildingsByDistance(buildings, state.location);
  }, [buildings, state]);

  const filteredBuildings = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    if (!needle) return rankedBuildings;
    return rankedBuildings.filter(
      (b) =>
        b.name.toLowerCase().includes(needle) ||
        b.address.toLowerCase().includes(needle),
    );
  }, [rankedBuildings, searchQuery]);

  const isChecking = state.status === "idle" || state.status === "checking";

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Pilih Building Terdekat
        </h1>
        <p className="text-sm text-muted-foreground">
          Pesan dari Store di Building Anda dengan pengantaran cepat oleh
          Courier internal Store, atau pindai QR Code Building secara langsung.
        </p>
      </section>

      {isChecking && (
        <Alert>
          <Spinner />
          <AlertTitle>Mendeteksi Lokasi GPS</AlertTitle>
          <AlertDescription>
            Mengurutkan daftar Building berdasarkan jarak terdekat dari posisi
            Anda saat ini.
          </AlertDescription>
        </Alert>
      )}

      {state.status === "ready" && (
        <Alert>
          <MapPinIcon />
          <AlertTitle className="flex flex-wrap items-center gap-2">
            <span>Diurutkan dari Building Terdekat</span>
            {state.location.source === "demo" && (
              <Badge variant="secondary">Mode Demo</Badge>
            )}
          </AlertTitle>
          <AlertDescription className="flex flex-col gap-2">
            <span>
              Anda hanya dapat membuat Order saat berada di dalam radius
              Building tujuan.
            </span>
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-9"
                onClick={refreshGps}
              >
                <LocateFixedIcon data-icon="inline-start" />
                <span>Deteksi Ulang Lokasi</span>
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {(state.status === "denied" || state.status === "unavailable") && (
        <Alert variant="destructive">
          <MapPinIcon />
          <AlertTitle>Pilih Building Secara Manual</AlertTitle>
          <AlertDescription className="flex flex-col gap-2">
            <span>
              Izin lokasi belum aktif. Anda tetap bisa memilih Building dan
              melihat daftar Store serta katalog Product dalam mode baca.
            </span>
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-9"
                onClick={refreshGps}
              >
                <LocateFixedIcon data-icon="inline-start" />
                <span>Deteksi Lokasi Terdekat</span>
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <InputGroup className="min-h-11">
        <InputGroupAddon align="inline-start">
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          placeholder="Cari nama Building atau alamat..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </InputGroup>

      {filteredBuildings.length === 0 ? (
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2Icon />
            </EmptyMedia>
            <EmptyTitle>
              {buildings.length === 0
                ? "Belum Ada Building Aktif"
                : "Building Tidak Ditemukan"}
            </EmptyTitle>
            <EmptyDescription>
              {buildings.length === 0
                ? "Platform Admin belum mengaktifkan Building di area ini."
                : "Coba ubah kata kunci pencarian Anda."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredBuildings.map((building) => (
            <Card key={building.id}>
              <CardHeader>
                <CardTitle>{building.name}</CardTitle>
                <CardDescription>{building.address}</CardDescription>
                {typeof building.distanceMeters === "number" && (
                  <CardAction>
                    <Badge
                      variant={
                        building.withinRadius ? "secondary" : "outline"
                      }
                    >
                      {formatDistanceMeters(building.distanceMeters)}
                    </Badge>
                  </CardAction>
                )}
              </CardHeader>

              <CardContent className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">
                  <StoreIcon data-icon="inline-start" />
                  <span>{building.activeStoreCount} Store Aktif</span>
                </Badge>
                <Badge variant="outline">
                  Radius {formatDistanceMeters(building.radiusMeters)}
                </Badge>
                {building.withinRadius && (
                  <Badge variant="default">Dalam Radius</Badge>
                )}
              </CardContent>

              <CardFooter className="mt-auto flex flex-wrap justify-between gap-2">
                {demoEnabled && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      simulateLocation(building.latitude, building.longitude)
                    }
                  >
                    <NavigationIcon data-icon="inline-start" />
                    <span>Simulasi di Sini</span>
                  </Button>
                )}
                <Button asChild className="ml-auto min-h-10">
                  <Link href={`/b/${building.slug}`}>
                    <span>Masuk ke Building</span>
                    <ArrowRightIcon data-icon="inline-end" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {orderHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HistoryIcon className="size-4 text-primary" />
              <span>Riwayat Order Terakhir</span>
            </CardTitle>
            <CardDescription>
              Order yang pernah Anda buat dari browser ini.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {orderHistory.slice(0, 5).map((entry) => (
              <div
                key={entry.trackingToken}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="font-medium text-foreground">
                    {entry.orderCode} · {entry.storeName}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {entry.buildingName} · {formatRupiah(entry.total)}
                  </span>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/track/${encodeURIComponent(entry.trackingToken)}`}>
                    <span>Pantau Order</span>
                    <ArrowRightIcon data-icon="inline-end" />
                  </Link>
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
