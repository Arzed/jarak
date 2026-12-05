import { and, asc, eq, type SQL } from "drizzle-orm";
import type { AppDb } from "@/db";
import {
  buildings,
  safeUserColumns,
  storeCouriers,
  stores,
  users,
  type SafeUser,
} from "@/db/schema";

async function queryStoreCouriers(
  db: AppDb,
  whereClause: SQL,
  limit?: number,
): Promise<SafeUser[]> {
  const baseQuery = db
    .select({ user: safeUserColumns })
    .from(storeCouriers)
    .innerJoin(users, eq(storeCouriers.userId, users.id))
    .where(whereClause)
    .orderBy(asc(users.name));

  const rows = limit ? await baseQuery.limit(limit) : await baseQuery;
  return rows.map((row) => ({
    ...row.user,
    role: "COURIER",
  }));
}

export async function listStoreCouriers(
  db: AppDb,
  storeId: string,
): Promise<SafeUser[]> {
  return queryStoreCouriers(
    db,
    and(eq(storeCouriers.storeId, storeId), eq(users.role, "COURIER"))!,
  );
}

export async function findStoreCourierByUserId(
  db: AppDb,
  storeId: string,
  courierUserId: string,
): Promise<SafeUser | null> {
  const [courier] = await queryStoreCouriers(
    db,
    and(
      eq(storeCouriers.storeId, storeId),
      eq(storeCouriers.userId, courierUserId),
      eq(users.role, "COURIER"),
    )!,
    1,
  );
  return courier ?? null;
}

export async function findCourierStoreWithBuilding(
  db: AppDb,
  courierUserId: string,
) {
  const [row] = await db
    .select({
      store: {
        id: stores.id,
        name: stores.name,
        isActive: stores.isActive,
        isOpen: stores.isOpen,
      },
      building: {
        id: buildings.id,
        name: buildings.name,
        address: buildings.address,
      },
    })
    .from(storeCouriers)
    .innerJoin(stores, eq(storeCouriers.storeId, stores.id))
    .innerJoin(buildings, eq(stores.buildingId, buildings.id))
    .where(eq(storeCouriers.userId, courierUserId))
    .limit(1);

  return row ?? null;
}
