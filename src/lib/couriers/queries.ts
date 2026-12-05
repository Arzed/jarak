import { and, asc, eq } from "drizzle-orm";
import type { AppDb } from "@/db";
import {
  buildings,
  safeUserColumns,
  storeCouriers,
  stores,
  users,
  type SafeUser,
} from "@/db/schema";

export async function listStoreCouriers(
  db: AppDb,
  storeId: string,
): Promise<SafeUser[]> {
  const rows = await db
    .select({ user: safeUserColumns })
    .from(storeCouriers)
    .innerJoin(users, eq(storeCouriers.userId, users.id))
    .where(and(eq(storeCouriers.storeId, storeId), eq(users.role, "COURIER")))
    .orderBy(asc(users.name));

  return rows.map((row) => ({
    ...row.user,
    role: "COURIER",
  }));
}

export async function findStoreCourierByUserId(
  db: AppDb,
  storeId: string,
  courierUserId: string,
): Promise<SafeUser | null> {
  const [row] = await db
    .select({ user: safeUserColumns })
    .from(storeCouriers)
    .innerJoin(users, eq(storeCouriers.userId, users.id))
    .where(
      and(
        eq(storeCouriers.storeId, storeId),
        eq(storeCouriers.userId, courierUserId),
        eq(users.role, "COURIER"),
      ),
    )
    .limit(1);

  if (!row) return null;
  return {
    ...row.user,
    role: "COURIER",
  };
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
