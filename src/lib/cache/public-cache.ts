import { revalidateTag, unstable_cache } from "next/cache";

export const PUBLIC_CATALOG_TTL_SECONDS = 300;
export const PUBLIC_BESTSELLERS_TTL_SECONDS = 120;

export const PUBLIC_CACHE_TAGS = {
  buildings: "public:buildings",
  building: (slug: string) => `public:building:${slug}`,
  stores: "public:stores",
  buildingStores: (buildingId: string) => `public:building-stores:${buildingId}`,
  catalogs: "public:catalogs",
  storeCatalog: (storeId: string) => `public:store-catalog:${storeId}`,
} as const;

interface FallbackEntry {
  value: unknown;
  tags: string[];
  expiresAt: number;
}

const fallbackCache = new Map<string, FallbackEntry>();

function isMissingNextCacheContextError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes("incrementalcache missing") ||
    msg.includes("static generation store missing") ||
    msg.includes("staticgenerationstore") ||
    msg.includes("workunitasyncstorage")
  );
}

export function resetFallbackPublicCache(): void {
  fallbackCache.clear();
}

export async function runCachedPublicQuery<T>(
  keyParts: string[],
  options: { tags: string[]; revalidate: number },
  loader: () => Promise<T>,
): Promise<T> {
  try {
    const cachedFn = unstable_cache(loader, keyParts, {
      tags: options.tags,
      revalidate: options.revalidate,
    });
    return await cachedFn();
  } catch (err) {
    if (!isMissingNextCacheContextError(err)) {
      throw err;
    }

    const cacheKey = keyParts.join("::");
    const now = Date.now();
    const existing = fallbackCache.get(cacheKey);
    if (existing && existing.expiresAt > now) {
      return existing.value as T;
    }

    const fresh = await loader();
    fallbackCache.set(cacheKey, {
      value: fresh,
      tags: options.tags,
      expiresAt: now + options.revalidate * 1000,
    });
    return fresh;
  }
}

export function invalidatePublicTags(tags: readonly string[]): void {
  const uniqueTags = Array.from(new Set(tags));

  for (const tag of uniqueTags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch (err) {
      if (!isMissingNextCacheContextError(err)) {
        throw err;
      }
    }
  }

  for (const [key, entry] of fallbackCache.entries()) {
    if (entry.tags.some((t) => uniqueTags.includes(t))) {
      fallbackCache.delete(key);
    }
  }
}

export function invalidateBuildingPublicCache(slugs?: string | string[]): void {
  const tags: string[] = [PUBLIC_CACHE_TAGS.buildings];
  if (typeof slugs === "string") {
    tags.push(PUBLIC_CACHE_TAGS.building(slugs));
  } else if (Array.isArray(slugs)) {
    for (const slug of slugs) {
      if (slug) tags.push(PUBLIC_CACHE_TAGS.building(slug));
    }
  }
  invalidatePublicTags(tags);
}

export function invalidateStorePublicCache(options?: {
  storeId?: string;
  buildingIds?: string[];
}): void {
  const tags: string[] = [PUBLIC_CACHE_TAGS.buildings];
  if (options?.buildingIds && options.buildingIds.length > 0) {
    for (const buildingId of options.buildingIds) {
      if (buildingId) {
        tags.push(PUBLIC_CACHE_TAGS.buildingStores(buildingId));
      }
    }
  } else {
    tags.push(PUBLIC_CACHE_TAGS.stores);
  }
  if (options?.storeId) {
    tags.push(PUBLIC_CACHE_TAGS.storeCatalog(options.storeId));
  } else {
    tags.push(PUBLIC_CACHE_TAGS.catalogs);
  }
  invalidatePublicTags(tags);
}

export function invalidateCatalogPublicCache(options: {
  storeId: string;
  buildingIds: string[];
}): void {
  invalidatePublicTags([
    PUBLIC_CACHE_TAGS.storeCatalog(options.storeId),
    ...options.buildingIds.map((buildingId) =>
      PUBLIC_CACHE_TAGS.buildingStores(buildingId),
    ),
  ]);
}

export function invalidateBestsellerPublicCache(options: {
  buildingIds: string[];
}): void {
  if (options.buildingIds.length === 0) return;
  invalidatePublicTags(
    options.buildingIds.map((buildingId) =>
      PUBLIC_CACHE_TAGS.buildingStores(buildingId),
    ),
  );
}
