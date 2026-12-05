import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getAdminStores } from "@/app/api/admin/stores/route";
import { GET as getAdminUsers } from "@/app/api/admin/users/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { GET as getCourierOrders } from "@/app/api/courier/orders/route";
import { GET as getPublicBuilding } from "@/app/api/public/buildings/[slug]/route";
import { GET as getPublicOrder } from "@/app/api/public/orders/[trackingToken]/route";
import { GET as getSellerOrders } from "@/app/api/seller/orders/route";
import type { AppDb } from "@/db";
import {
  buildings,
  orderItems,
  orders,
  productCategories,
  products,
  productVariants,
  storeCouriers,
  stores,
  users,
} from "@/db/schema";
import {
  DEMO_ACCOUNTS,
  DEMO_ORDER_TOKENS,
  seedDemoData,
} from "@/db/seed-demo";
import { createTestDb, extractCookieHeader, jsonRequest } from "@/test/db";

describe("Demo Seed Script Idempotency & 5-Role Readiness", () => {
  let db: AppDb;
  let cleanup: () => Promise<void>;

  beforeEach(async () => {
    const testCtx = await createTestDb();
    db = testCtx.db;
    cleanup = testCtx.cleanup;
  });

  afterEach(async () => {
    await cleanup();
  });

  async function snapshotCounts() {
    const [
      userRows,
      buildingRows,
      storeRows,
      courierRows,
      categoryRows,
      productRows,
      variantRows,
      orderRows,
      orderItemRows,
    ] = await Promise.all([
      db.select().from(users),
      db.select().from(buildings),
      db.select().from(stores),
      db.select().from(storeCouriers),
      db.select().from(productCategories),
      db.select().from(products),
      db.select().from(productVariants),
      db.select().from(orders),
      db.select().from(orderItems),
    ]);

    return {
      users: userRows.length,
      buildings: buildingRows.length,
      stores: storeRows.length,
      storeCouriers: courierRows.length,
      productCategories: categoryRows.length,
      products: productRows.length,
      productVariants: variantRows.length,
      orders: orderRows.length,
      orderItems: orderItemRows.length,
    };
  }

  async function loginAs(identifier: string, password: string): Promise<string> {
    const res = await postLogin(
      jsonRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { identifier, password },
      }),
    );
    expect(res.status).toBe(200);
    return extractCookieHeader(res);
  }

  it("seeds all required entities idempotently across repeated executions", async () => {
    const first = await seedDemoData(db);
    expect(first.buildingSlugs).toEqual([
      "menara-sudirman",
      "apartemen-kuningan",
      "wisma-satrio",
    ]);
    expect(first.storeIds).toHaveLength(4);
    expect(first.courierCount).toBe(3);
    expect(first.orderCodes).toHaveLength(5);

    const countsAfterFirst = await snapshotCounts();
    expect(countsAfterFirst).toEqual({
      users: 9,
      buildings: 3,
      stores: 4,
      storeCouriers: 3,
      productCategories: 6,
      products: 7,
      productVariants: 7,
      orders: 5,
      orderItems: 7,
    });

    // Store state diversity: Active+Open, Active+Closed, Inactive
    const seededStores = await db.select().from(stores);
    expect(seededStores.some((s) => s.isActive && s.isOpen)).toBe(true);
    expect(seededStores.some((s) => s.isActive && !s.isOpen)).toBe(true);
    expect(seededStores.some((s) => !s.isActive)).toBe(true);
    for (const s of seededStores) {
      expect(s.logoUrl).toMatch(/^https:\/\//);
    }

    // Products include demo image URLs and variant availability states
    const seededProducts = await db.select().from(products);
    for (const p of seededProducts) {
      expect(p.imageUrl).toMatch(/^https:\/\//);
    }
    const seededVariants = await db.select().from(productVariants);
    expect(seededVariants.some((v) => !v.isAvailable)).toBe(true);

    // Orders cover all 5 active lifecycle statuses with consistent totals
    const seededOrders = await db.select().from(orders);
    expect(seededOrders.map((o) => o.status).sort()).toEqual([
      "COMPLETED",
      "DELIVERING",
      "PENDING",
      "PREPARING",
      "READY",
    ]);
    for (const o of seededOrders) {
      expect(o.subtotal + o.deliveryFee).toBe(o.total);
    }

    // Second run must be strictly idempotent with zero duplicate records
    const second = await seedDemoData(db);
    expect(second).toEqual(first);

    const countsAfterSecond = await snapshotCounts();
    expect(countsAfterSecond).toEqual(countsAfterFirst);
  });

  it("supports all 5 roles via real API endpoints on seeded demo records", async () => {
    await seedDemoData(db);

    // 1. Buyer (unauthenticated) discovers Menara Sudirman & public order tracking
    const buildingRes = await getPublicBuilding(
      new Request("http://localhost/api/public/buildings/menara-sudirman"),
      { params: Promise.resolve({ slug: "menara-sudirman" }) },
    );
    expect(buildingRes.status).toBe(200);
    const buildingBody = (await buildingRes.json()) as {
      stores: Array<{ name: string; isOpen: boolean }>;
    };
    expect(buildingBody.stores.map((s) => [s.name, s.isOpen])).toEqual([
      ["Kopi Lantai 3", true],
      ["Roti Sore", false],
    ]);

    const kuninganRes = await getPublicBuilding(
      new Request("http://localhost/api/public/buildings/apartemen-kuningan"),
      { params: Promise.resolve({ slug: "apartemen-kuningan" }) },
    );
    expect(kuninganRes.status).toBe(200);
    const kuninganBody = (await kuninganRes.json()) as {
      stores: Array<{ name: string }>;
    };
    // Inactive Store "Matcha Baru" must remain hidden from Buyers
    expect(kuninganBody.stores.map((s) => s.name)).toEqual(["Dapur Nusantara"]);

    const trackRes = await getPublicOrder(
      new Request(
        `http://localhost/api/public/orders/${DEMO_ORDER_TOKENS.completed}`,
      ),
      { params: Promise.resolve({ trackingToken: DEMO_ORDER_TOKENS.completed }) },
    );
    expect(trackRes.status).toBe(200);
    const trackBody = (await trackRes.json()) as {
      order: { status: string; paymentStatus: string; orderCode: string };
    };
    expect(trackBody.order.orderCode).toBe("JRK-DEMO-0005");
    expect(trackBody.order.status).toBe("COMPLETED");
    expect(trackBody.order.paymentStatus).toBe("PAID");

    // 2. Super Admin
    const superCookie = await loginAs(
      DEMO_ACCOUNTS.superAdmin.email,
      DEMO_ACCOUNTS.superAdmin.password,
    );
    const usersRes = await getAdminUsers(
      jsonRequest("http://localhost/api/admin/users", {
        method: "GET",
        cookie: superCookie,
      }),
    );
    expect(usersRes.status).toBe(200);
    const usersBody = (await usersRes.json()) as { users: Array<{ role: string }> };
    expect(usersBody.users).toHaveLength(9);

    // 3. Platform Admin sees Inactive Store awaiting moderation
    const platformCookie = await loginAs(
      DEMO_ACCOUNTS.platformAdmin.email,
      DEMO_ACCOUNTS.platformAdmin.password,
    );
    const storesRes = await getAdminStores(
      jsonRequest("http://localhost/api/admin/stores?status=inactive", {
        method: "GET",
        cookie: platformCookie,
      }),
    );
    expect(storesRes.status).toBe(200);
    const storesBody = (await storesRes.json()) as {
      stores: Array<{ name: string; isActive: boolean }>;
    };
    expect(storesBody.stores.map((s) => s.name)).toEqual(["Matcha Baru"]);

    // 4. Seller views seeded Store Orders across PENDING..DELIVERING
    const sellerCookie = await loginAs(
      DEMO_ACCOUNTS.sellers.kopi.email,
      DEMO_ACCOUNTS.sellers.kopi.password,
    );
    const sellerOrdersRes = await getSellerOrders(
      jsonRequest("http://localhost/api/seller/orders", {
        method: "GET",
        cookie: sellerCookie,
      }),
    );
    expect(sellerOrdersRes.status).toBe(200);
    const sellerOrdersBody = (await sellerOrdersRes.json()) as {
      orders: Array<{ orderCode: string; status: string }>;
    };
    expect(sellerOrdersBody.orders).toHaveLength(4);

    // 5. Courier views available READY Order and active DELIVERING Order
    const courierCookie = await loginAs(
      DEMO_ACCOUNTS.couriers.kopi1.email,
      DEMO_ACCOUNTS.couriers.kopi1.password,
    );
    const courierOrdersRes = await getCourierOrders(
      jsonRequest("http://localhost/api/courier/orders", {
        method: "GET",
        cookie: courierCookie,
      }),
    );
    expect(courierOrdersRes.status).toBe(200);
    const courierBody = (await courierOrdersRes.json()) as {
      storeName: string;
      orders: Array<{ orderCode: string; status: string; courierId: string | null }>;
    };
    expect(courierBody.storeName).toBe("Kopi Lantai 3");
    expect(
      courierBody.orders.map((o) => [o.orderCode, o.status]).sort(),
    ).toEqual([
      ["JRK-DEMO-0003", "READY"],
      ["JRK-DEMO-0004", "DELIVERING"],
    ]);
  });
});
