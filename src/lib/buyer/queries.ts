import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { AppDb } from "@/db";
import { buildings, products, productVariants, stores } from "@/db/schema";
import {
  listStoreCategories,
  listStoreProductsWithVariants,
} from "@/lib/catalog/queries";

export interface PublicBuildingRecord {
  id: string;
  name: string;
  slug: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  activeStoreCount: number;
}

export interface PublicMatchedProductRecord {
  id: string;
  name: string;
  basePrice: number;
  isAvailable: boolean;
  variantCount: number;
  minVariantPrice: number | null;
}

export interface PublicStoreRecord {
  id: string;
  buildingId: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  deliveryFee: number;
  isOpen: boolean;
  productCount: number;
  matchedProducts: PublicMatchedProductRecord[];
}

export async function listPublicActiveBuildings(
  db: AppDb,
): Promise<PublicBuildingRecord[]> {
  const buildingRows = await db
    .select({
      id: buildings.id,
      name: buildings.name,
      slug: buildings.slug,
      address: buildings.address,
      latitude: buildings.latitude,
      longitude: buildings.longitude,
      radiusMeters: buildings.radiusMeters,
    })
    .from(buildings)
    .where(eq(buildings.isActive, true))
    .orderBy(asc(buildings.name));

  if (buildingRows.length === 0) return [];

  const countRows = await db
    .select({
      buildingId: stores.buildingId,
      count: sql<number>`count(*)::int`,
    })
    .from(stores)
    .where(
      and(
        eq(stores.isActive, true),
        inArray(
          stores.buildingId,
          buildingRows.map((b) => b.id),
        ),
      ),
    )
    .groupBy(stores.buildingId);

  const countByBuilding = new Map(
    countRows.map((row) => [row.buildingId, Number(row.count)]),
  );

  return buildingRows.map((building) => ({
    ...building,
    activeStoreCount: countByBuilding.get(building.id) ?? 0,
  }));
}

export async function getPublicBuildingBySlug(
  db: AppDb,
  slug: string,
): Promise<PublicBuildingRecord | null> {
  const [building] = await db
    .select({
      id: buildings.id,
      name: buildings.name,
      slug: buildings.slug,
      address: buildings.address,
      latitude: buildings.latitude,
      longitude: buildings.longitude,
      radiusMeters: buildings.radiusMeters,
    })
    .from(buildings)
    .where(and(eq(buildings.slug, slug), eq(buildings.isActive, true)))
    .limit(1);

  if (!building) return null;

  const [storeCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(stores)
    .where(and(eq(stores.buildingId, building.id), eq(stores.isActive, true)));

  return {
    ...building,
    activeStoreCount: Number(storeCount?.count ?? 0),
  };
}

export async function listPublicBuildingStores(
  db: AppDb,
  buildingId: string,
  options: { q?: string } = {},
): Promise<PublicStoreRecord[]> {
  const storeRows = await db
    .select({
      id: stores.id,
      buildingId: stores.buildingId,
      name: stores.name,
      description: stores.description,
      logoUrl: stores.logoUrl,
      deliveryFee: stores.deliveryFee,
      isOpen: stores.isOpen,
    })
    .from(stores)
    .where(and(eq(stores.buildingId, buildingId), eq(stores.isActive, true)))
    .orderBy(desc(stores.isOpen), asc(stores.name));

  if (storeRows.length === 0) return [];

  const storeIds = storeRows.map((s) => s.id);
  const productRows = await db
    .select({
      id: products.id,
      storeId: products.storeId,
      name: products.name,
      description: products.description,
      basePrice: products.basePrice,
      isAvailable: products.isAvailable,
    })
    .from(products)
    .where(inArray(products.storeId, storeIds))
    .orderBy(asc(products.name));

  const productIds = productRows.map((p) => p.id);
  const variantPriceStats = new Map<
    string,
    { count: number; minPrice: number }
  >();

  if (productIds.length > 0) {
    const variants = await db
      .select({
        productId: productVariants.productId,
        price: productVariants.price,
      })
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds));

    for (const v of variants) {
      const prev = variantPriceStats.get(v.productId);
      if (!prev) {
        variantPriceStats.set(v.productId, { count: 1, minPrice: v.price });
      } else {
        variantPriceStats.set(v.productId, {
          count: prev.count + 1,
          minPrice: Math.min(prev.minPrice, v.price),
        });
      }
    }
  }

  const productsByStore = new Map<string, typeof productRows>();
  for (const product of productRows) {
    const existing = productsByStore.get(product.storeId);
    if (existing) {
      existing.push(product);
    } else {
      productsByStore.set(product.storeId, [product]);
    }
  }

  const needle = options.q?.trim().toLowerCase() ?? "";
  const results: PublicStoreRecord[] = [];

  for (const store of storeRows) {
    const storeProducts = productsByStore.get(store.id) ?? [];
    if (!needle) {
      results.push({
        ...store,
        productCount: storeProducts.length,
        matchedProducts: [],
      });
      continue;
    }

    const storeMatches =
      store.name.toLowerCase().includes(needle) ||
      (store.description ?? "").toLowerCase().includes(needle);

    const matchedProducts = storeProducts
      .filter(
        (product) =>
          product.name.toLowerCase().includes(needle) ||
          (product.description ?? "").toLowerCase().includes(needle),
      )
      .map((product) => {
        const stats = variantPriceStats.get(product.id);
        return {
          id: product.id,
          name: product.name,
          basePrice: product.basePrice,
          isAvailable: product.isAvailable,
          variantCount: stats?.count ?? 0,
          minVariantPrice: stats ? stats.minPrice : null,
        };
      });

    if (storeMatches || matchedProducts.length > 0) {
      results.push({
        ...store,
        productCount: storeProducts.length,
        matchedProducts,
      });
    }
  }

  return results;
}

export async function getPublicStoreCatalog(
  db: AppDb,
  buildingSlug: string,
  storeId: string,
  options: { categoryId?: string; q?: string } = {},
) {
  const building = await getPublicBuildingBySlug(db, buildingSlug);
  if (!building) return null;

  const [store] = await db
    .select({
      id: stores.id,
      buildingId: stores.buildingId,
      name: stores.name,
      description: stores.description,
      logoUrl: stores.logoUrl,
      deliveryFee: stores.deliveryFee,
      isOpen: stores.isOpen,
    })
    .from(stores)
    .where(
      and(
        eq(stores.id, storeId),
        eq(stores.buildingId, building.id),
        eq(stores.isActive, true),
      ),
    )
    .limit(1);

  if (!store) return null;

  const [categories, allProducts] = await Promise.all([
    listStoreCategories(db, store.id),
    listStoreProductsWithVariants(db, store.id),
  ]);

  const needle = options.q?.trim().toLowerCase() ?? "";
  const categoryFilter = options.categoryId?.trim() ?? "";

  const filteredProducts = allProducts.filter((product) => {
    if (categoryFilter === "uncategorized" && product.categoryId !== null) {
      return false;
    }
    if (
      categoryFilter &&
      categoryFilter !== "uncategorized" &&
      product.categoryId !== categoryFilter
    ) {
      return false;
    }
    if (!needle) return true;
    return (
      product.name.toLowerCase().includes(needle) ||
      (product.description ?? "").toLowerCase().includes(needle)
    );
  });

  return {
    building,
    store,
    categories,
    products: filteredProducts,
  };
}
