"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRightIcon,
  MapPinIcon,
  SearchIcon,
  StoreIcon,
} from "lucide-react";
import { useBuyerCart } from "@/lib/buyer/cart";
import { formatDistanceMeters, formatRupiah } from "@/lib/format";
import { useBuyerLocation } from "@/lib/geo/client-location";
import type {
  PublicBuildingItem,
  PublicStoreItem,
} from "@/components/buyer/buyer-types";
import { CartBar } from "@/components/buyer/cart-bar";
import { GeofenceBanner } from "@/components/buyer/geofence-banner";
import { StoreCardSkeletonGrid } from "@/components/skeletons/page-skeletons";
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

export function BuildingStoreBrowser({
  building,
  initialStores,
  demoEnabled,
}: {
  building: PublicBuildingItem;
  initialStores: PublicStoreItem[];
  demoEnabled: boolean;
}) {
  const router = useRouter();
  const cart = useBuyerCart();
  const { state, refreshGps, simulateLocation } = useBuyerLocation({
    demoEnabled,
    autoRequest: true,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [stores, setStores] = useState<PublicStoreItem[]>(initialStores);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      if (!trimmed) {
        setStores(initialStores);
        setSearching(false);
        return;
      }

      setSearching(true);
      try {
        const res = await fetch(
          `/api/public/buildings/${encodeURIComponent(building.slug)}?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { stores?: PublicStoreItem[] };
        if (data.stores) {
          setStores(data.stores);
        }
      } catch (err) {
        if ((err as { name?: string }).name !== "AbortError") {
          setSearching(false);
        }
      } finally {
        setSearching(false);
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [building.slug, initialStores, searchQuery]);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">
            <MapPinIcon data-icon="inline-start" />
            <span>Radius {formatDistanceMeters(building.radiusMeters)}</span>
          </Badge>
          <Badge variant="secondary">
            {building.activeStoreCount} Store Aktif
          </Badge>
        </div>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {building.name}
        </h1>
        <p className="text-sm text-muted-foreground">{building.address}</p>
      </section>

      <GeofenceBanner
        building={building}
        locationState={state}
        demoEnabled={demoEnabled}
        onRefreshGps={refreshGps}
        onSimulateBuildingLocation={() =>
          simulateLocation(building.latitude, building.longitude)
        }
      />

      <InputGroup className="min-h-11">
        <InputGroupAddon align="inline-start">
          {searching ? <Spinner /> : <SearchIcon />}
        </InputGroupAddon>
        <InputGroupInput
          placeholder="Cari nama Store atau Product di Building ini..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </InputGroup>

      {searching ? (
        <StoreCardSkeletonGrid count={4} />
      ) : stores.length === 0 ? (
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <StoreIcon />
            </EmptyMedia>
            <EmptyTitle>
              {initialStores.length === 0
                ? "Belum Ada Store Aktif"
                : "Store atau Product Tidak Ditemukan"}
            </EmptyTitle>
            <EmptyDescription>
              {initialStores.length === 0
                ? "Belum ada Store yang disetujui beroperasi di Building ini."
                : "Coba kata kunci lain untuk mencari Store atau Product."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {stores.map((store) => (
            <Card key={store.id}>
              <CardHeader>
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
                    {store.logoUrl ? (
                      <Image
                        src={store.logoUrl}
                        alt={store.name}
                        width={56}
                        height={56}
                        unoptimized
                        className="size-14 object-cover"
                      />
                    ) : (
                      <StoreIcon className="size-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <CardTitle>{store.name}</CardTitle>
                    {store.description && (
                      <CardDescription className="line-clamp-2">
                        {store.description}
                      </CardDescription>
                    )}
                  </div>
                </div>
                <CardAction>
                  <Badge variant={store.isOpen ? "secondary" : "destructive"}>
                    {store.isOpen ? "Buka" : "Tutup"}
                  </Badge>
                </CardAction>
              </CardHeader>

              <CardContent className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>
                    Delivery Fee:{" "}
                    <strong className="text-foreground">
                      {store.deliveryFee === 0
                        ? "Gratis"
                        : formatRupiah(store.deliveryFee)}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>{store.productCount} Product</span>
                </div>

                {store.matchedProducts.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {store.matchedProducts.slice(0, 3).map((product) => (
                      <Badge key={product.id} variant="outline">
                        {product.name} ·{" "}
                        {formatRupiah(
                          product.minVariantPrice ?? product.basePrice,
                        )}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>

              <CardFooter className="mt-auto justify-end">
                <Button
                  asChild
                  variant={store.isOpen ? "default" : "outline"}
                  className="min-h-10 w-full sm:w-auto"
                >
                  <Link href={`/b/${building.slug}/stores/${store.id}`}>
                    <span>Lihat Katalog</span>
                    <ArrowRightIcon data-icon="inline-end" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {cart.buildingSlug === building.slug && cart.storeId && (
        <CartBar
          cart={cart}
          onOpenCart={() =>
            router.push(`/b/${building.slug}/stores/${cart.storeId}`)
          }
        />
      )}
    </div>
  );
}
