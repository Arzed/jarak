import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postAdminBuilding } from "@/app/api/admin/buildings/route";
import { PATCH as patchAdminBuilding } from "@/app/api/admin/buildings/[id]/route";
import { PATCH as patchAdminStore } from "@/app/api/admin/stores/[id]/route";
import { POST as postAdminUser } from "@/app/api/admin/users/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { POST as postRegisterSeller } from "@/app/api/auth/register-seller/route";
import { POST as postPublicOrder } from "@/app/api/public/orders/route";
import {
  GET as getSellerOrderById,
  PATCH as patchSellerOrderById,
} from "@/app/api/seller/orders/[id]/route";
import { GET as getSellerOrders } from "@/app/api/seller/orders/route";
import { POST as postProduct } from "@/app/api/seller/products/route";
import { POST as postSellerStore } from "@/app/api/seller/store/route";
import type { AppDb } from "@/db";
import { seedSuperAdmin } from "@/db/seed-super-admin";
import { createTestDb, extractCookieHeader, jsonRequest } from "@/test/db";

describe("Seller Order Dashboard & Simplified Order Lifecycle API integration", () => {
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

  async function setupOrderActors() {
    await seedSuperAdmin(db, {
      email: "super@jarak.id",
      phone: "628110000001",
      password: "super-password",
    });
    const superCookie = await loginAs("super@jarak.id", "super-password");

    await postAdminUser(
      jsonRequest("http://localhost/api/admin/users", {
        method: "POST",
        cookie: superCookie,
        body: {
          name: "Platform Admin",
          email: "platform@jarak.id",
          password: "password123",
          role: "PLATFORM_ADMIN",
        },
      }),
    );
    const platformCookie = await loginAs("platform@jarak.id", "password123");

    const buildingRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Menara T7",
          slug: "menara-t7",
          address: "Jl. Jenderal Sudirman No. 7",
          latitude: -6.22,
          longitude: 106.82,
          radiusMeters: 200,
        },
      }),
    );
    const building = (await buildingRes.json()).building as {
      id: string;
      slug: string;
    };

    // Seller A + Store A
    const regA = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller T7 A",
          email: "seller-t7-a@jarak.id",
          password: "password123",
        },
      }),
    );
    const sellerACookie = extractCookieHeader(regA);
    const storeARes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          buildingId: building.id,
          name: "Kopi T7",
          whatsappNumber: "081277771111",
          deliveryFee: 2000,
        },
      }),
    );
    const storeA = (await storeARes.json()).store as { id: string };
    await patchAdminStore(
      jsonRequest(`http://localhost/api/admin/stores/${storeA.id}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { isActive: true },
      }),
      { params: Promise.resolve({ id: storeA.id }) },
    );

    const kopiRes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Es Kopi Susu", basePrice: 18000, isAvailable: true },
      }),
    );
    const prodKopi = (await kopiRes.json()).product as { id: string };

    // Seller B + Store B
    const regB = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller T7 B",
          email: "seller-t7-b@jarak.id",
          password: "password123",
        },
      }),
    );
    const sellerBCookie = extractCookieHeader(regB);
    const storeBRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: sellerBCookie,
        body: {
          buildingId: building.id,
          name: "Warung T7",
          whatsappNumber: "081277772222",
          deliveryFee: 1000,
        },
      }),
    );
    const storeB = (await storeBRes.json()).store as { id: string };
    await patchAdminStore(
      jsonRequest(`http://localhost/api/admin/stores/${storeB.id}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { isActive: true },
      }),
      { params: Promise.resolve({ id: storeB.id }) },
    );

    const sotoRes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: sellerBCookie,
        body: { name: "Soto Ayam", basePrice: 25000, isAvailable: true },
      }),
    );
    const prodSoto = (await sotoRes.json()).product as { id: string };

    // Seller without a Store yet
    const regNoStore = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller T7 No Store",
          email: "seller-t7-nostore@jarak.id",
          password: "password123",
        },
      }),
    );
    const sellerNoStoreCookie = extractCookieHeader(regNoStore);

    return {
      superCookie,
      platformCookie,
      building,
      sellerACookie,
      storeA,
      prodKopi,
      sellerBCookie,
      storeB,
      prodSoto,
      sellerNoStoreCookie,
    };
  }

  async function placeOrder(input: {
    buildingSlug: string;
    storeId: string;
    productId: string;
    buyerName?: string;
    deliveryPoint?: string;
  }) {
    const res = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          buildingSlug: input.buildingSlug,
          storeId: input.storeId,
          buyerName: input.buyerName ?? "Buyer T7",
          deliveryPoint: input.deliveryPoint ?? "Lantai 7 Ruang 7A",
          latitude: -6.22,
          longitude: 106.82,
          lines: [
            {
              productId: input.productId,
              quantity: 1,
            },
          ],
        },
      }),
    );
    expect(res.status).toBe(201);
    return (await res.json()).order as {
      id: string;
      orderCode: string;
      status: string;
    };
  }

  it("Slice 1: allows only PENDING -> CANCELLED, rejects legacy/COMPLETED statuses and paymentStatus payloads", async () => {
    const { building, sellerACookie, storeA, prodKopi } =
      await setupOrderActors();

    const order1 = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeA.id,
      productId: prodKopi.id,
      buyerName: "Ghost Buyer",
    });

    // Reject removed statuses (400 validation error)
    for (const removedStatus of ["PREPARING", "READY", "DELIVERING", "COMPLETED"]) {
      expect(
        (
          await patchSellerOrderById(
            jsonRequest(`http://localhost/api/seller/orders/${order1.id}`, {
              method: "PATCH",
              cookie: sellerACookie,
              body: { status: removedStatus },
            }),
            { params: Promise.resolve({ id: order1.id }) },
          )
        ).status,
      ).toBe(400);
    }

    // Reject removed paymentStatus payload (400 validation error)
    expect(
      (
        await patchSellerOrderById(
          jsonRequest(`http://localhost/api/seller/orders/${order1.id}`, {
            method: "PATCH",
            cookie: sellerACookie,
            body: { paymentStatus: "PAID" },
          }),
          { params: Promise.resolve({ id: order1.id }) },
        )
      ).status,
    ).toBe(400);

    // Valid cancellation: PENDING -> CANCELLED, without paymentStatus in response
    const cancelRes = await patchSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${order1.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: { status: "CANCELLED" },
      }),
      { params: Promise.resolve({ id: order1.id }) },
    );
    expect(cancelRes.status).toBe(200);
    const cancelBody = (await cancelRes.json()) as {
      order: { status: string; [key: string]: unknown };
    };
    expect(cancelBody.order.status).toBe("CANCELLED");
    expect("paymentStatus" in cancelBody.order).toBe(false);
  });

  it("Slice 2: lists and filters Seller Orders by PENDING/CANCELLED and returns detail without paymentStatus", async () => {
    const { building, sellerACookie, storeA, prodKopi } =
      await setupOrderActors();

    const pendingOrder = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeA.id,
      productId: prodKopi.id,
    });
    const cancelledOrder = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeA.id,
      productId: prodKopi.id,
      buyerName: "Batal Buyer",
    });
    await patchSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${cancelledOrder.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: { status: "CANCELLED" },
      }),
      { params: Promise.resolve({ id: cancelledOrder.id }) },
    );

    const listPending = await getSellerOrders(
      jsonRequest("http://localhost/api/seller/orders?status=PENDING", {
        method: "GET",
        cookie: sellerACookie,
      }),
    );
    expect(listPending.status).toBe(200);
    const listBody = (await listPending.json()) as {
      orders: Array<{ id: string; status: string; [key: string]: unknown }>;
      counts: Record<string, number>;
    };
    expect(listBody.orders.map((o) => o.id)).toEqual([pendingOrder.id]);
    expect("paymentStatus" in listBody.orders[0]).toBe(false);
    expect(listBody.counts).toEqual({ PENDING: 1, CANCELLED: 1 });

    const listCancelled = await getSellerOrders(
      jsonRequest("http://localhost/api/seller/orders?status=CANCELLED", {
        method: "GET",
        cookie: sellerACookie,
      }),
    );
    expect(listCancelled.status).toBe(200);
    const cancelledListBody = (await listCancelled.json()) as {
      orders: Array<{ id: string; status: string }>;
    };
    expect(cancelledListBody.orders.map((o) => o.id)).toEqual([
      cancelledOrder.id,
    ]);

    expect(
      (
        await getSellerOrders(
          jsonRequest("http://localhost/api/seller/orders?status=COMPLETED", {
            method: "GET",
            cookie: sellerACookie,
          }),
        )
      ).status,
    ).toBe(400);

    const detailRes = await getSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${pendingOrder.id}`, {
        method: "GET",
        cookie: sellerACookie,
      }),
      { params: Promise.resolve({ id: pendingOrder.id }) },
    );
    expect(detailRes.status).toBe(200);
    const detailBody = (await detailRes.json()) as {
      order: { status: string; [key: string]: unknown };
    };
    expect(detailBody.order.status).toBe("PENDING");
    expect("paymentStatus" in detailBody.order).toBe(false);
  });

  it("Slice 3: enforces strict cross-Store isolation and RBAC on Seller Order routes", async () => {
    const {
      superCookie,
      platformCookie,
      building,
      sellerACookie,
      storeA,
      prodKopi,
      sellerBCookie,
      storeB,
      prodSoto,
      sellerNoStoreCookie,
    } = await setupOrderActors();

    const orderA = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeA.id,
      productId: prodKopi.id,
    });
    const orderB = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeB.id,
      productId: prodSoto.id,
    });

    // Unauthenticated -> 401
    expect(
      (
        await getSellerOrders(
          jsonRequest("http://localhost/api/seller/orders", { method: "GET" }),
        )
      ).status,
    ).toBe(401);

    // Non-SELLER -> 403
    for (const cookie of [superCookie, platformCookie]) {
      expect(
        (
          await getSellerOrders(
            jsonRequest("http://localhost/api/seller/orders", {
              method: "GET",
              cookie,
            }),
          )
        ).status,
      ).toBe(403);
    }

    // Seller without Store -> 404
    expect(
      (
        await getSellerOrders(
          jsonRequest("http://localhost/api/seller/orders", {
            method: "GET",
            cookie: sellerNoStoreCookie,
          }),
        )
      ).status,
    ).toBe(404);

    // Seller A only sees Order A
    const listA = (await (
      await getSellerOrders(
        jsonRequest("http://localhost/api/seller/orders", {
          method: "GET",
          cookie: sellerACookie,
        }),
      )
    ).json()) as { orders: Array<{ id: string }> };
    expect(listA.orders.map((o) => o.id)).toEqual([orderA.id]);

    // Seller B cannot GET or PATCH Seller A's Order -> 404
    expect(
      (
        await getSellerOrderById(
          jsonRequest(`http://localhost/api/seller/orders/${orderA.id}`, {
            method: "GET",
            cookie: sellerBCookie,
          }),
          { params: Promise.resolve({ id: orderA.id }) },
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await patchSellerOrderById(
          jsonRequest(`http://localhost/api/seller/orders/${orderA.id}`, {
            method: "PATCH",
            cookie: sellerBCookie,
            body: { status: "CANCELLED" },
          }),
          { params: Promise.resolve({ id: orderA.id }) },
        )
      ).status,
    ).toBe(404);

    // Seller B still has own Order B intact
    expect(
      (
        await getSellerOrderById(
          jsonRequest(`http://localhost/api/seller/orders/${orderB.id}`, {
            method: "GET",
            cookie: sellerBCookie,
          }),
          { params: Promise.resolve({ id: orderB.id }) },
        )
      ).status,
    ).toBe(200);
  });

  it("Slice 4: Seller can still view and cancel in-flight Orders when Platform Admin deactivates Store and Building while new Orders are blocked", async () => {
    const {
      platformCookie,
      building,
      sellerACookie,
      storeA,
      prodKopi,
    } = await setupOrderActors();

    const inFlightOrder = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeA.id,
      productId: prodKopi.id,
    });

    // Platform Admin deactivates Store A and Building
    await patchAdminStore(
      jsonRequest(`http://localhost/api/admin/stores/${storeA.id}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { isActive: false },
      }),
      { params: Promise.resolve({ id: storeA.id }) },
    );
    await patchAdminBuilding(
      jsonRequest(`http://localhost/api/admin/buildings/${building.id}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { isActive: false },
      }),
      { params: Promise.resolve({ id: building.id }) },
    );

    // New public Buyer Order is blocked (404)
    const blockedNewOrder = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          buildingSlug: building.slug,
          storeId: storeA.id,
          buyerName: "Late Buyer",
          deliveryPoint: "Lobby",
          latitude: -6.22,
          longitude: 106.82,
          lines: [{ productId: prodKopi.id, quantity: 1 }],
        },
      }),
    );
    expect(blockedNewOrder.status).toBe(404);

    // Seller STILL sees the in-flight Order and can cancel it if needed
    const listRes = await getSellerOrders(
      jsonRequest("http://localhost/api/seller/orders", {
        method: "GET",
        cookie: sellerACookie,
      }),
    );
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as {
      orders: Array<{
        id: string;
        storeIsActive: boolean;
        buildingIsActive: boolean;
      }>;
    };
    expect(listData.orders).toHaveLength(1);
    expect(listData.orders[0].storeIsActive).toBe(false);
    expect(listData.orders[0].buildingIsActive).toBe(false);

    const cancelRes = await patchSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${inFlightOrder.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: { status: "CANCELLED" },
      }),
      { params: Promise.resolve({ id: inFlightOrder.id }) },
    );
    expect(cancelRes.status).toBe(200);

    const finalOrder = (await (
      await getSellerOrderById(
        jsonRequest(`http://localhost/api/seller/orders/${inFlightOrder.id}`, {
          method: "GET",
          cookie: sellerACookie,
        }),
        { params: Promise.resolve({ id: inFlightOrder.id }) },
      )
    ).json()) as {
      order: { status: string };
    };
    expect(finalOrder.order.status).toBe("CANCELLED");
  });
});
