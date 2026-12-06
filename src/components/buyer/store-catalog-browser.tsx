"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ClockIcon,
  ImageIcon,
  MinusIcon,
  PackageIcon,
  PlusIcon,
  StoreIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  addLineToCart,
  buildCartLineKey,
  replaceCartAndAddLine,
  updateCartLineQuantity,
  useBuyerCart,
  type CartLineInput,
} from "@/lib/buyer/cart";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
  const [detailProduct, setDetailProduct] = useState<PublicProductItem | null>(
    null,
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [pendingReplace, setPendingReplace] = useState<{
    conflictStoreName: string;
    line: CartLineInput;
  } | null>(null);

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
      }),
    [products, selectedCategoryId],
  );

  const targetStore = useMemo(
    () => ({
      buildingSlug: building.slug,
      buildingName: building.name,
      storeId: store.id,
      storeName: store.name,
      deliveryFee: store.deliveryFee,
    }),
    [building.slug, building.name, store.id, store.name, store.deliveryFee],
  );

  const canQuickOrder = store.isOpen && canOrderByGeofence;

  function handleQuickAdd(product: PublicProductItem) {
    if (!canQuickOrder || !product.isAvailable) return;
    if (product.variants.length > 0) {
      setDetailProduct(product);
      return;
    }

    const line: CartLineInput = {
      productId: product.id,
      variantId: null,
      productName: product.name,
      variantName: null,
      unitPrice: product.basePrice,
      quantity: 1,
      notes: "",
    };

    const result = addLineToCart(targetStore, line);
    if (!result.ok) {
      setPendingReplace({
        conflictStoreName: result.conflict.currentStoreName,
        line,
      });
      return;
    }
    toast.success(`${product.name} ditambahkan ke keranjang`);
  }

  function handleConfirmReplace() {
    if (!pendingReplace) return;
    replaceCartAndAddLine(targetStore, pendingReplace.line);
    toast.success(
      `Keranjang diganti & ${pendingReplace.line.productName} ditambahkan`,
    );
    setPendingReplace(null);
  }

  return (
    <div className="flex flex-col gap-5 pb-24">
      <GeofenceBanner
        building={building}
        locationState={state}
        demoEnabled={demoEnabled}
        storeClosed={!store.isOpen}
        compactInRange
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
            Ongkir:{" "}
            <strong className="text-foreground">
              {store.deliveryFee === 0
                ? "Gratis"
                : formatRupiah(store.deliveryFee)}
            </strong>
          </span>
          <span>·</span>
          <span>{products.length} Menu</span>
        </CardContent>
      </Card>

      {!store.isOpen && (
        <Alert variant="destructive">
          <ClockIcon />
          <AlertTitle>Warung Sedang Tutup</AlertTitle>
          <AlertDescription>
            {store.name} saat ini berstatus Tutup sehingga menu hanya dapat
            dilihat tanpa memesan.
          </AlertDescription>
        </Alert>
      )}

      {(categories.length > 0 || hasUncategorizedProducts) && (
        <div
          role="group"
          aria-label="Filter Kategori Menu"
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

      {filteredProducts.length === 0 ? (
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PackageIcon />
            </EmptyMedia>
            <EmptyTitle>
              {products.length === 0
                ? "Belum Ada Menu di Warung Ini"
                : "Menu Tidak Ditemukan"}
            </EmptyTitle>
            <EmptyDescription>
              {products.length === 0
                ? "Penjual belum menambahkan menu ke warung ini."
                : "Coba pilih kategori menu lainnya."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {filteredProducts.map((product) => {
            const categoryName = product.categoryId
              ? categoryNameById.get(product.categoryId)
              : undefined;
            const hasVariants = product.variants.length > 0;
            const baseLineKey = buildCartLineKey(product.id, null);
            const inCartLine =
              !hasVariants && cart.storeId === store.id
                ? cart.lines.find((line) => line.key === baseLineKey)
                : undefined;
            const variantCartQty =
              hasVariants && cart.storeId === store.id
                ? cart.lines
                    .filter((line) => line.productId === product.id)
                    .reduce((sum, line) => sum + line.quantity, 0)
                : 0;

            return (
              <Card
                key={product.id}
                data-testid={`product-card-${product.id}`}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setDetailProduct(product)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setDetailProduct(product);
                    }
                  }}
                  className="flex flex-1 cursor-pointer flex-col gap-(--card-spacing) text-left focus-visible:outline-none"
                >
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
                        {product.isAvailable ? "Tersedia" : "Habis"}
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
                      {hasVariants && (
                        <Badge variant="outline">
                          {product.variants.length} varian
                        </Badge>
                      )}
                      {variantCartQty > 0 && (
                        <Badge variant="default">
                          {variantCartQty} di keranjang
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </div>

                <CardFooter className="mt-auto justify-end">
                  {inCartLine && canQuickOrder ? (
                    <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Kurangi ${product.name}`}
                        className="min-h-9 min-w-9"
                        onClick={() =>
                          updateCartLineQuantity(
                            inCartLine.key,
                            inCartLine.quantity - 1,
                          )
                        }
                      >
                        <MinusIcon />
                      </Button>
                      <span
                        data-testid={`product-qty-${product.id}`}
                        className="min-w-8 text-center text-sm font-bold tabular-nums text-foreground"
                      >
                        {inCartLine.quantity}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        aria-label={`Tambah ${product.name}`}
                        className="min-h-9 min-w-9"
                        disabled={inCartLine.quantity >= 99}
                        onClick={() =>
                          updateCartLineQuantity(
                            inCartLine.key,
                            inCartLine.quantity + 1,
                          )
                        }
                      >
                        <PlusIcon />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canQuickOrder || !product.isAvailable}
                      className="min-h-10 w-full sm:w-auto"
                      onClick={() => handleQuickAdd(product)}
                    >
                      <PlusIcon data-icon="inline-start" />
                      <span>
                        {!product.isAvailable
                          ? "Habis"
                          : hasVariants
                            ? "Pilih Varian"
                            : "Tambah"}
                      </span>
                    </Button>
                  )}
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
            cart.buildingSlug &&
            cart.buildingSlug !== building.slug &&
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

      <AlertDialog
        open={Boolean(pendingReplace)}
        onOpenChange={(open) => {
          if (!open) setPendingReplace(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ganti Keranjang dari Warung Lain?</AlertDialogTitle>
            <AlertDialogDescription>
              Keranjang Anda saat ini berisi menu dari{" "}
              {pendingReplace?.conflictStoreName}. Setiap pesanan hanya berlaku
              untuk satu warung. Ganti isi keranjang dengan menu dari{" "}
              {store.name}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmReplace}>
              Ganti Keranjang
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
