import {
  and,
  asc,
  desc,
  eq,
  exists,
  ilike,
  inArray,
  or,
  type SQL,
} from "drizzle-orm";
import type { AppDb } from "@/db";
import {
  buildings,
  safeUserColumns,
  storeBuildings,
  stores,
  users,
} from "@/db/schema";

export interface BuildingSummary {
  id: string;
  name: string;
  slug: string;
  address: string;
  isActive: boolean;
}

const buildingSummaryColumns = {
  id: buildings.id,
  name: buildings.name,
  slug: buildings.slug,
  address: buildings.address,
  isActive: buildings.isActive,
} as const;

export async function queryBuildingsByStoreIds(
  db: AppDb,
  storeIds: string[],
): Promise<Map<string, BuildingSummary[]>> {
  const result = new Map<string, BuildingSummary[]>();
  if (storeIds.length === 0) return result;

  const rows = await db
    .select({
      storeId: storeBuildings.storeId,
      building: buildingSummaryColumns,
    })
    .from(storeBuildings)
    .innerJoin(buildings, eq(storeBuildings.buildingId, buildings.id))
    .where(inArray(storeBuildings.storeId, storeIds))
    .orderBy(asc(buildings.name));

  for (const row of rows) {
    const existing = result.get(row.storeId);
    if (existing) {
      existing.push(row.building);
    } else {
      result.set(row.storeId, [row.building]);
    }
  }

  return result;
}

export async function findSellerStoreWithBuildings(
  db: AppDb,
  sellerId: string,
) {
  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.sellerId, sellerId))
    .limit(1);

  if (!store) return null;

  const buildingsMap = await queryBuildingsByStoreIds(db, [store.id]);
  return {
    ...store,
    buildings: buildingsMap.get(store.id) ?? [],
  };
}

async function queryStoresWithDetails(
  db: AppDb,
  whereClause: SQL | undefined,
  limit?: number,
) {
  const baseQuery = db
    .select({
      store: stores,
      seller: safeUserColumns,
    })
    .from(stores)
    .innerJoin(users, eq(stores.sellerId, users.id))
    .where(whereClause)
    .orderBy(desc(stores.createdAt));

  const rows = limit ? await baseQuery.limit(limit) : await baseQuery;
  if (rows.length === 0) return [];

  const buildingsMap = await queryBuildingsByStoreIds(
    db,
    rows.map((row) => row.store.id),
  );

  return rows.map((row) => ({
    ...row.store,
    buildings: buildingsMap.get(row.store.id) ?? [],
    seller: row.seller,
  }));
}

export async function listStoresWithDetails(
  db: AppDb,
  filters: {
    buildingId?: string;
    status?: "active" | "inactive";
    q?: string;
  } = {},
) {
  const conditions: SQL[] = [];
  if (filters.buildingId) {
    conditions.push(
      exists(
        db
          .select({ id: storeBuildings.storeId })
          .from(storeBuildings)
          .where(
            and(
              eq(storeBuildings.storeId, stores.id),
              eq(storeBuildings.buildingId, filters.buildingId),
            ),
          ),
      ),
    );
  }
  if (filters.status === "active") {
    conditions.push(eq(stores.isActive, true));
  } else if (filters.status === "inactive") {
    conditions.push(eq(stores.isActive, false));
  }
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    const searchCond = or(
      ilike(stores.name, pattern),
      ilike(users.name, pattern),
      exists(
        db
          .select({ id: storeBuildings.storeId })
          .from(storeBuildings)
          .innerJoin(buildings, eq(storeBuildings.buildingId, buildings.id))
          .where(
            and(
              eq(storeBuildings.storeId, stores.id),
              ilike(buildings.name, pattern),
            ),
          ),
      ),
    );
    if (searchCond) conditions.push(searchCond);
  }

  return queryStoresWithDetails(
    db,
    conditions.length > 0 ? and(...conditions) : undefined,
  );
}

export async function getStoreWithDetailsById(db: AppDb, storeId: string) {
  const [store] = await queryStoresWithDetails(db, eq(stores.id, storeId), 1);
  return store ?? null;
}
