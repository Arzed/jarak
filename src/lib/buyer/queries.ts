import { and, asc, desc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { getDb, type AppDb } from "@/db";
import {
  buildings,
  orderItems,
  orders,
  products,
  productVariants,
  stores,
} from "@/db/schema";
import { filterCatalogProducts } from "@/lib/buyer/filters";
import {
  PUBLIC_BESTSELLERS_TTL_SECONDS,
  PUBLIC_CACHE_TAGS,
  PUBLIC_CATALOG_TTL_SECONDS,
  runCachedPublicQuery,
} from "@/lib/cache/public-cache";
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

export interface PublicStoreHeader {
  id: string;
  buildingId: string;
  name: string;
  description: string | null;
  whatsappNumber: string;
  logoUrl: string | null;
  deliveryFee: number;
  isOpen: boolean;
}

export interface PublicBestsellerProductRecord {
  id: string;
  name: string;
  imageUrl: string | null;
  price: number;
}

export interface PublicStoreRecord extends PublicStoreHeader {
  productCount: number;
  topProducts: PublicBestsellerProductRecord[];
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
      whatsappNumber: stores.whatsappNumber,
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
      imageUrl: products.imageUrl,
      basePrice: products.basePrice,
      isAvailable: products.isAvailable,
    })
    .from(products)
    .where(inArray(products.storeId, storeIds))
    .orderBy(asc(products.name));

  const productIds = productRows.map((p) => p.id);
  const variantPriceStats = new Map<
    string,
    { count: number; minPrice: number; minAvailablePrice: number | null }
  >();

  if (productIds.length > 0) {
    const variants = await db
      .select({
        productId: productVariants.productId,
        price: productVariants.price,
        isAvailable: productVariants.isAvailable,
      })
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds));

    for (const v of variants) {
      const prev = variantPriceStats.get(v.productId);
      if (!prev) {
        variantPriceStats.set(v.productId, {
          count: 1,
          minPrice: v.price,
          minAvailablePrice: v.isAvailable ? v.price : null,
        });
      } else {
        variantPriceStats.set(v.productId, {
          count: prev.count + 1,
          minPrice: Math.min(prev.minPrice, v.price),
          minAvailablePrice: v.isAvailable
            ? prev.minAvailablePrice === null
              ? v.price
              : Math.min(prev.minAvailablePrice, v.price)
            : prev.minAvailablePrice,
        });
      }
    }
  }

  const soldQtyByProductId = new Map<string, number>();
  if (productIds.length > 0) {
    const salesRows = await db
      .select({
        productId: orderItems.productId,
        totalQty: sql<number>`coalesce(sum(${orderItems.quantity}), 0)::int`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(
        and(
          inArray(orders.storeId, storeIds),
          ne(orders.status, "CANCELLED"),
          isNotNull(orderItems.productId),
        ),
      )
      .groupBy(orderItems.productId);

    for (const row of salesRows) {
      if (row.productId) {
        soldQtyByProductId.set(row.productId, Number(row.totalQty));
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
    const topProducts: PublicBestsellerProductRecord[] = storeProducts
      .filter((product) => {
        if (!product.isAvailable) return false;
        const stats = variantPriceStats.get(product.id);
        if (stats && stats.count > 0 && stats.minAvailablePrice === null) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff =
          (soldQtyByProductId.get(b.id) ?? 0) -
          (soldQtyByProductId.get(a.id) ?? 0);
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name);
      })
      .slice(0, 3)
      .map((product) => {
        const stats = variantPriceStats.get(product.id);
        return {
          id: product.id,
          name: product.name,
          imageUrl: product.imageUrl,
          price: stats?.minAvailablePrice ?? product.basePrice,
        };
      });

    if (!needle) {
      results.push({
        ...store,
        productCount: storeProducts.length,
        topProducts,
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
        topProducts,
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
      whatsappNumber: stores.whatsappNumber,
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

  const filteredProducts = filterCatalogProducts(allProducts, options);

  return {
    building,
    store,
    categories,
    products: filteredProducts,
  };
}

export async function getCachedPublicActiveBuildings(): Promise<
  PublicBuildingRecord[]
> {
  return runCachedPublicQuery(
    ["public-active-buildings"],
    {
      tags: [PUBLIC_CACHE_TAGS.buildings],
      revalidate: PUBLIC_CATALOG_TTL_SECONDS,
    },
    async () => {
      const db = await getDb();
      return listPublicActiveBuildings(db);
    },
  );
}

export async function getCachedPublicBuildingBySlug(
  slug: string,
): Promise<PublicBuildingRecord | null> {
  return runCachedPublicQuery(
    ["public-building-by-slug", slug],
    {
      tags: [PUBLIC_CACHE_TAGS.buildings, PUBLIC_CACHE_TAGS.building(slug)],
      revalidate: PUBLIC_CATALOG_TTL_SECONDS,
    },
    async () => {
      const db = await getDb();
      return getPublicBuildingBySlug(db, slug);
    },
  );
}

export async function getCachedPublicBuildingStores(
  buildingId: string,
  options: { q?: string } = {},
): Promise<PublicStoreRecord[]> {
  const needle = options.q?.trim();
  if (needle) {
    const db = await getDb();
    return listPublicBuildingStores(db, buildingId, { q: needle });
  }

  return runCachedPublicQuery(
    ["public-building-stores", buildingId],
    {
      tags: [
        PUBLIC_CACHE_TAGS.stores,
        PUBLIC_CACHE_TAGS.buildingStores(buildingId),
      ],
      revalidate: PUBLIC_BESTSELLERS_TTL_SECONDS,
    },
    async () => {
      const db = await getDb();
      return listPublicBuildingStores(db, buildingId);
    },
  );
}

export async function getCachedPublicStoreCatalog(
  buildingSlug: string,
  storeId: string,
  options: { categoryId?: string; q?: string } = {},
) {
  const baseCatalog = await runCachedPublicQuery(
    ["public-store-catalog", buildingSlug, storeId],
    {
      tags: [
        PUBLIC_CACHE_TAGS.building(buildingSlug),
        PUBLIC_CACHE_TAGS.catalogs,
        PUBLIC_CACHE_TAGS.storeCatalog(storeId),
      ],
      revalidate: PUBLIC_CATALOG_TTL_SECONDS,
    },
    async () => {
      const db = await getDb();
      return getPublicStoreCatalog(db, buildingSlug, storeId);
    },
  );

  if (!baseCatalog) return null;

  return {
    ...baseCatalog,
    products: filterCatalogProducts(baseCatalog.products, options),
  };
}
