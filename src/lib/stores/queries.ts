import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import type { AppDb } from "@/db";
import { buildings, safeUserColumns, stores, users } from "@/db/schema";

const buildingSummaryColumns = {
  id: buildings.id,
  name: buildings.name,
  slug: buildings.slug,
  address: buildings.address,
  isActive: buildings.isActive,
} as const;

export async function findSellerStoreWithBuilding(
  db: AppDb,
  sellerId: string,
) {
  const [row] = await db
    .select({
      store: stores,
      building: buildingSummaryColumns,
    })
    .from(stores)
    .innerJoin(buildings, eq(stores.buildingId, buildings.id))
    .where(eq(stores.sellerId, sellerId))
    .limit(1);

  if (!row) return null;
  return {
    ...row.store,
    building: row.building,
  };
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
    conditions.push(eq(stores.buildingId, filters.buildingId));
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
      ilike(buildings.name, pattern),
      ilike(users.name, pattern),
    );
    if (searchCond) conditions.push(searchCond);
  }

  const rows = await db
    .select({
      store: stores,
      building: buildingSummaryColumns,
      seller: safeUserColumns,
    })
    .from(stores)
    .innerJoin(buildings, eq(stores.buildingId, buildings.id))
    .innerJoin(users, eq(stores.sellerId, users.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(stores.createdAt));

  return rows.map((row) => ({
    ...row.store,
    building: row.building,
    seller: row.seller,
  }));
}

export async function getStoreWithDetailsById(db: AppDb, storeId: string) {
  const [row] = await db
    .select({
      store: stores,
      building: buildingSummaryColumns,
      seller: safeUserColumns,
    })
    .from(stores)
    .innerJoin(buildings, eq(stores.buildingId, buildings.id))
    .innerJoin(users, eq(stores.sellerId, users.id))
    .where(eq(stores.id, storeId))
    .limit(1);

  if (!row) return null;
  return {
    ...row.store,
    building: row.building,
    seller: row.seller,
  };
}
