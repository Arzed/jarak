"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ClockIcon,
  ImageIcon,
  PackageIcon,
  SearchIcon,
  StoreIcon,
} from "lucide-react";
import { useBuyerCart } from "@/lib/buyer/cart";
import {
  ALL_CATEGORIES_FILTER,
  filterCatalogProducts,
  UNCATEGORIZED_CATEGORY_FILTER,
} from "@/lib/buyer/filters";
import { formatRupiah } from "@/lib/format";
import { useBuyerLocation } from "@/lib/geo/client-location";
import type {
  PublicBuildingItem,
  PublicCategoryItem,
  PublicProductItem,
  PublicStoreHeader,
} from "@/components/buyer/buyer-types";
import { CartBar } from "@/components/buyer/cart-bar";
import { CartCheckoutDialog } from "@/components/buyer/cart-checkout-dialog";
import {
  GeofenceBanner,
  useBuildingGeofenceStatus,
} from "@/components/buyer/geofence-banner";
import { ProductDetailDialog } from "@/components/buyer/product-detail-dialog";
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

function formatPublicProductPrice(product: PublicProductItem): string {
  if (product.variants.length === 0) {
    return formatRupiah(product.basePrice);
  }
  const prices = product.variants.map((v) => v.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (min === max) {
    return formatRupiah(min);
  }
  return `Mulai ${formatRupiah(min)}`;
}

export function StoreCatalogBrowser({
  building,
  store,
  categories,
  products,
  demoEnabled,
}: {
  building: PublicBuildingItem;
  store: PublicStoreHeader;
  categories: PublicCategoryItem[];
  products: PublicProductItem[];
  demoEnabled: boolean;
}) {
  const { state, refreshGps, simulateLocation } = useBuyerLocation({
    demoEnabled,
    autoRequest: true,
  });
  const { canOrder: canOrderByGeofence } = useBuildingGeofenceStatus(
    building,
    state,
  );

  const router = useRouter();
  const cart = useBuyerCart();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    ALL_CATEGORIES_FILTER,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [detailProduct, setDetailProduct] = useState<PublicProductItem | null>(
    null,
  );
  const [cartOpen, setCartOpen] = useState(false);

  const hasUncategorizedProducts = useMemo(
    () => products.some((p) => p.categoryId === null),
    [products],
  );

  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const filteredProducts = useMemo(
    () =>
      filterCatalogProducts(products, {
        categoryId: selectedCategoryId,
        q: searchQuery,
      }),
    [products, selectedCategoryId, searchQuery],
  );

  return (
    <div className="flex flex-col gap-6">
      <GeofenceBanner
        building={building}
        locationState={state}
        demoEnabled={demoEnabled}
        storeClosed={!store.isOpen}
        onRefreshGps={refreshGps}
        onSimulateBuildingLocation={() =>
          simulateLocation(building.latitude, building.longitude)
        }
      />

      <Card>
        <CardHeader>
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
              {store.logoUrl ? (
                <Image
                  src={store.logoUrl}
                  alt={store.name}
                  width={64}
                  height={64}
                  unoptimized
                  className="size-16 object-cover"
                />
              ) : (
                <StoreIcon className="size-6 text-muted-foreground" />
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <CardTitle>{store.name}</CardTitle>
              <CardDescription>
                {store.description ?? `Beroperasi di ${building.name}`}
              </CardDescription>
            </div>
          </div>
          <CardAction>
            <Badge variant={store.isOpen ? "secondary" : "destructive"}>
              {store.isOpen ? "Buka" : "Tutup"}
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span>
            Delivery Fee:{" "}
            <strong className="text-foreground">
              {store.deliveryFee === 0
                ? "Gratis"
                : formatRupiah(store.deliveryFee)}
            </strong>
          </span>
          <span>·</span>
          <span>{products.length} Product</span>
        </CardContent>
      </Card>

      {!store.isOpen && (
        <Alert variant="destructive">
          <ClockIcon />
          <AlertTitle>Store Sedang Tutup</AlertTitle>
          <AlertDescription>
            {store.name} saat ini berstatus Tutup sehingga katalog hanya dapat
            dilihat tanpa membuat Order.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-3">
        <InputGroup className="min-h-11">
          <InputGroupAddon align="inline-start">
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Cari Product di Store ini..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </InputGroup>

        {(categories.length > 0 || hasUncategorizedProducts) && (
          <div
            role="group"
            aria-label="Filter Product Category"
            className="flex flex-wrap gap-2"
          >
            <Button
              type="button"
              size="sm"
              variant={
                selectedCategoryId === ALL_CATEGORIES_FILTER
                  ? "default"
                  : "outline"
              }
              onClick={() => setSelectedCategoryId(ALL_CATEGORIES_FILTER)}
            >
              Semua
            </Button>
            {categories.map((category) => (
              <Button
                key={category.id}
                type="button"
                size="sm"
                variant={
                  selectedCategoryId === category.id ? "default" : "outline"
                }
                onClick={() => setSelectedCategoryId(category.id)}
              >
                {category.name}
              </Button>
            ))}
            {hasUncategorizedProducts && (
              <Button
                type="button"
                size="sm"
                variant={
                  selectedCategoryId === UNCATEGORIZED_CATEGORY_FILTER
                    ? "default"
                    : "outline"
                }
                onClick={() =>
                  setSelectedCategoryId(UNCATEGORIZED_CATEGORY_FILTER)
                }
              >
                Tanpa Kategori
              </Button>
            )}
          </div>
        )}
      </div>

      {filteredProducts.length === 0 ? (
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PackageIcon />
            </EmptyMedia>
            <EmptyTitle>
              {products.length === 0
                ? "Belum Ada Product di Store Ini"
                : "Product Tidak Ditemukan"}
            </EmptyTitle>
            <EmptyDescription>
              {products.length === 0
                ? "Seller belum menambahkan Product ke katalog Store ini."
                : "Coba pilih Product Category lain atau ubah kata kunci pencarian."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {filteredProducts.map((product) => {
            const categoryName = product.categoryId
              ? categoryNameById.get(product.categoryId)
              : undefined;

            return (
              <Card key={product.id}>
                <CardHeader>
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
                      {product.imageUrl ? (
                        <Image
                          src={product.imageUrl}
                          alt={product.name}
                          width={64}
                          height={64}
                          unoptimized
                          className="size-16 object-cover"
                        />
                      ) : (
                        <ImageIcon className="size-6 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <CardTitle>{product.name}</CardTitle>
                      {categoryName && (
                        <CardDescription>{categoryName}</CardDescription>
                      )}
                    </div>
                  </div>
                  <CardAction>
                    <Badge
                      variant={
                        product.isAvailable ? "secondary" : "destructive"
                      }
                    >
                      {product.isAvailable ? "Available" : "Unavailable"}
                    </Badge>
                  </CardAction>
                </CardHeader>

                <CardContent className="flex flex-col gap-2">
                  {product.description && (
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {product.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold tabular-nums text-foreground">
                      {formatPublicProductPrice(product)}
                    </span>
                    {product.variants.length > 0 && (
                      <Badge variant="outline">
                        {product.variants.length} varian
                      </Badge>
                    )}
                  </div>
                </CardContent>

                <CardFooter className="mt-auto justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-10 w-full sm:w-auto"
                    onClick={() => setDetailProduct(product)}
                  >
                    Lihat Detail
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <CartBar
        cart={cart}
        onOpenCart={() => {
          if (
            cart.storeId !== store.id &&
            cart.buildingSlug &&
            cart.storeId
          ) {
            router.push(`/b/${cart.buildingSlug}/stores/${cart.storeId}`);
          } else {
            setCartOpen(true);
          }
        }}
      />

      <ProductDetailDialog
        product={detailProduct}
        building={building}
        store={store}
        canOrderByGeofence={canOrderByGeofence}
        onOpenChange={(open) => {
          if (!open) setDetailProduct(null);
        }}
      />

      <CartCheckoutDialog
        open={cartOpen}
        cart={cart}
        locationState={state}
        canOrderByGeofence={canOrderByGeofence}
        storeIsOpen={cart.storeId === store.id ? store.isOpen : true}
        onOpenChange={setCartOpen}
      />
    </div>
  );
}
