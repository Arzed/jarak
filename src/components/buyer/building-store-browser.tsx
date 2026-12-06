"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRightIcon, FlameIcon, ImageIcon, StoreIcon } from "lucide-react";
import { useBuyerCart } from "@/lib/buyer/cart";
import { formatRupiah } from "@/lib/format";
import { useBuyerLocation } from "@/lib/geo/client-location";
import type {
  PublicBuildingItem,
  PublicStoreItem,
} from "@/components/buyer/buyer-types";
import { CartBar } from "@/components/buyer/cart-bar";
import { CartCheckoutDialog } from "@/components/buyer/cart-checkout-dialog";
import {
  GeofenceBanner,
  useBuildingGeofenceStatus,
} from "@/components/buyer/geofence-banner";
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

export function BuildingStoreBrowser({
  building,
  initialStores,
  demoEnabled,
}: {
  building: PublicBuildingItem;
  initialStores: PublicStoreItem[];
  demoEnabled: boolean;
}) {
  const cart = useBuyerCart();
  const { state, refreshGps, simulateLocation } = useBuyerLocation({
    demoEnabled,
    autoRequest: true,
  });
  const { canOrder: canOrderByGeofence } = useBuildingGeofenceStatus(
    building,
    state,
  );
  const [cartOpen, setCartOpen] = useState(false);

  const cartStore = initialStores.find((s) => s.id === cart.storeId);

  return (
    <div className="flex flex-col gap-5 pb-20">
      <section className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">
            {building.activeStoreCount} Warung Aktif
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
        hideWhenInRange
        onRefreshGps={refreshGps}
        onSimulateBuildingLocation={() =>
          simulateLocation(building.latitude, building.longitude)
        }
      />

      {initialStores.length === 0 ? (
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <StoreIcon />
            </EmptyMedia>
            <EmptyTitle>Belum Ada Warung Aktif</EmptyTitle>
            <EmptyDescription>
              Belum ada warung yang beroperasi di lokasi ini.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {initialStores.map((store) => (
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

              <CardContent className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>
                    Ongkir:{" "}
                    <strong className="text-foreground">
                      {store.deliveryFee === 0
                        ? "Gratis"
                        : formatRupiah(store.deliveryFee)}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>{store.productCount} Menu</span>
                </div>

                {store.topProducts.length > 0 && (
                  <div
                    data-testid={`store-top-products-${store.id}`}
                    className="flex flex-col gap-2"
                  >
                    <span className="flex items-center gap-1 text-xs font-semibold text-foreground">
                      <FlameIcon className="size-3.5 text-primary" />
                      <span>Menu Terlaris</span>
                    </span>
                    <div
                      data-testid={`store-top-products-scroll-${store.id}`}
                      className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1.5"
                    >
                      {store.topProducts.map((product) => (
                        <Link
                          key={product.id}
                          href={`/b/${building.slug}/stores/${store.id}`}
                          className="flex w-32 shrink-0 snap-start flex-col overflow-hidden rounded-lg border bg-card transition hover:border-primary/40"
                        >
                          <div className="flex h-20 w-full items-center justify-center overflow-hidden bg-muted">
                            {product.imageUrl ? (
                              <Image
                                src={product.imageUrl}
                                alt={product.name}
                                width={128}
                                height={80}
                                unoptimized
                                className="h-20 w-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="size-5 text-muted-foreground" />
                            )}
                          </div>
                          <div className="flex flex-col gap-0.5 p-2">
                            <span className="truncate text-xs font-medium text-foreground">
                              {product.name}
                            </span>
                            <span className="text-xs font-semibold tabular-nums text-primary">
                              {formatRupiah(product.price)}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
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
                    <span>Lihat Menu</span>
                    <ArrowRightIcon data-icon="inline-end" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {cart.buildingSlug === building.slug && cart.storeId && (
        <CartBar cart={cart} onOpenCart={() => setCartOpen(true)} />
      )}

      <CartCheckoutDialog
        open={cartOpen}
        cart={cart}
        locationState={state}
        canOrderByGeofence={canOrderByGeofence}
        storeIsOpen={cartStore ? cartStore.isOpen : true}
        storeWhatsapp={cartStore?.whatsappNumber ?? cart.storeWhatsapp}
        onOpenChange={setCartOpen}
      />
    </div>
  );
}
