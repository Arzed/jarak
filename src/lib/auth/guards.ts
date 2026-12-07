import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, type AppDb } from "@/db";
import {
  products,
  storeBuildings,
  stores,
  type ProductRow,
  type SafeUser,
  type StoreRow,
} from "@/db/schema";
import { USER_ROLES, type UserRole } from "@/lib/auth/roles";
import {
  getSessionUser,
  readSessionTokenFromRequest,
} from "@/lib/auth/session";
import { parseUuidParam } from "@/lib/http";

export type RoleGuardContext =
  | { ok: true; user: SafeUser; db: AppDb }
  | { ok: false; response: NextResponse };

export type SuperAdminContext = RoleGuardContext;

export async function requireRole(
  request: Request,
  allowedRoles: readonly UserRole[],
): Promise<RoleGuardContext> {
  const token = readSessionTokenFromRequest(request);
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const db = await getDb();
  const user = await getSessionUser(db, token);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (!allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { ok: true, user, db };
}

export function requireSuperAdmin(
  request: Request,
): Promise<RoleGuardContext> {
  return requireRole(request, ["SUPER_ADMIN"]);
}

export function requirePlatformOrSuperAdmin(
  request: Request,
): Promise<RoleGuardContext> {
  return requireRole(request, ["SUPER_ADMIN", "PLATFORM_ADMIN"]);
}

export function requireSeller(request: Request): Promise<RoleGuardContext> {
  return requireRole(request, ["SELLER"]);
}

export type SellerStoreGuardContext =
  | {
      ok: true;
      user: SafeUser;
      store: StoreRow;
      buildingIds: string[];
      db: AppDb;
    }
  | { ok: false; response: NextResponse };

export async function requireSellerStore(
  request: Request,
): Promise<SellerStoreGuardContext> {
  const auth = await requireSeller(request);
  if (!auth.ok) return auth;

  const [store] = await auth.db
    .select()
    .from(stores)
    .where(eq(stores.sellerId, auth.user.id))
    .limit(1);

  if (!store) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Buat profil warung terlebih dahulu sebelum mengelola katalog" },
        { status: 404 },
      ),
    };
  }

  const buildingRows = await auth.db
    .select({ buildingId: storeBuildings.buildingId })
    .from(storeBuildings)
    .where(eq(storeBuildings.storeId, store.id));

  return {
    ok: true,
    user: auth.user,
    store,
    buildingIds: buildingRows.map((row) => row.buildingId),
    db: auth.db,
  };
}

export type SellerStoreProductGuardContext =
  | {
      ok: true;
      user: SafeUser;
      store: StoreRow;
      buildingIds: string[];
      product: ProductRow;
      db: AppDb;
    }
  | { ok: false; response: NextResponse };

export async function requireSellerStoreProduct(
  request: Request,
  rawProductId: string,
): Promise<SellerStoreProductGuardContext> {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth;

  const parsedProductId = parseUuidParam(rawProductId, "ID menu tidak valid");
  if (!parsedProductId.ok) return parsedProductId;

  const [product] = await auth.db
    .select()
    .from(products)
    .where(
      and(
        eq(products.id, parsedProductId.id),
        eq(products.storeId, auth.store.id),
      ),
    )
    .limit(1);

  if (!product) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Menu tidak ditemukan" },
        { status: 404 },
      ),
    };
  }

  return {
    ok: true,
    user: auth.user,
    store: auth.store,
    buildingIds: auth.buildingIds,
    product,
    db: auth.db,
  };
}

export function requireAuthenticated(
  request: Request,
): Promise<RoleGuardContext> {
  return requireRole(request, USER_ROLES);
}

export function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { code?: unknown; cause?: { code?: unknown } };
  return record.code === "23505" || record.cause?.code === "23505";
}
