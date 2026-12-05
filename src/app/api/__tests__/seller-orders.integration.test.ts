import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postAdminBuilding } from "@/app/api/admin/buildings/route";
import { PATCH as patchAdminBuilding } from "@/app/api/admin/buildings/[id]/route";
import { PATCH as patchAdminStore } from "@/app/api/admin/stores/[id]/route";
import { POST as postAdminUser } from "@/app/api/admin/users/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { POST as postRegisterSeller } from "@/app/api/auth/register-seller/route";
import { POST as postPublicOrder } from "@/app/api/public/orders/route";
import { GET as getPublicOrderByToken } from "@/app/api/public/orders/[trackingToken]/route";
import {
  GET as getSellerOrderById,
  PATCH as patchSellerOrderById,
} from "@/app/api/seller/orders/[id]/route";
import { GET as getSellerOrders } from "@/app/api/seller/orders/route";
import { POST as postProduct } from "@/app/api/seller/products/route";
import { POST as postVariant } from "@/app/api/seller/products/[id]/variants/route";
import { POST as postSellerStore } from "@/app/api/seller/store/route";
import type { AppDb } from "@/db";
import { orders, users } from "@/db/schema";
import { seedSuperAdmin } from "@/db/seed-super-admin";
import { createTestDb, extractCookieHeader, jsonRequest } from "@/test/db";

describe("Seller Order Dashboard, State Machine, & Self-Delivery API integration", () => {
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

    await postAdminUser(
      jsonRequest("http://localhost/api/admin/users", {
        method: "POST",
        cookie: superCookie,
        body: {
          name: "Courier Satu",
          email: "courier@jarak.id",
          password: "password123",
          role: "COURIER",
        },
      }),
    );
    const courierCookie = await loginAs("courier@jarak.id", "password123");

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
    const varRes = await postVariant(
      jsonRequest(`http://localhost/api/seller/products/${prodKopi.id}/variants`, {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Large", price: 24000, isAvailable: true },
      }),
      { params: Promise.resolve({ id: prodKopi.id }) },
    );
    const varLarge = (await varRes.json()).variant as { id: string };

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
      courierCookie,
      building,
      sellerACookie,
      storeA,
      prodKopi,
      varLarge,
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
    variantId?: string | null;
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
          buyerWhatsapp: "081200001111",
          deliveryPoint: input.deliveryPoint ?? "Lantai 7 Ruang 7A",
          latitude: -6.22,
          longitude: 106.82,
          lines: [
            {
              productId: input.productId,
              variantId: input.variantId ?? null,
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
      trackingToken: string;
      status: string;
      paymentStatus: string;
      isSelfDelivered: boolean;
    };
  }

  it("Slice 1: enforces valid Order state transitions, self-delivery flow, ghost-order cancellation, and rejects illegal transitions (409)", async () => {
    const { building, sellerACookie, storeA, prodKopi, varLarge } =
      await setupOrderActors();

    const order1 = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeA.id,
      productId: prodKopi.id,
      variantId: varLarge.id,
    });
    const order2 = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeA.id,
      productId: prodKopi.id,
      variantId: varLarge.id,
      buyerName: "Ghost Buyer",
    });

    // Reject illegal jumps
    expect(
      (
        await patchSellerOrderById(
          jsonRequest(`http://localhost/api/seller/orders/${order1.id}`, {
            method: "PATCH",
            cookie: sellerACookie,
            body: { status: "READY" },
          }),
          { params: Promise.resolve({ id: order1.id }) },
        )
      ).status,
    ).toBe(409);

    expect(
      (
        await patchSellerOrderById(
          jsonRequest(`http://localhost/api/seller/orders/${order1.id}`, {
            method: "PATCH",
            cookie: sellerACookie,
            body: { status: "COMPLETED" },
          }),
          { params: Promise.resolve({ id: order1.id }) },
        )
      ).status,
    ).toBe(409);

    // Valid full self-delivery flow: PENDING -> PREPARING -> READY -> DELIVERING (self) -> COMPLETED
    for (const nextStatus of ["PREPARING", "READY"] as const) {
      const res = await patchSellerOrderById(
        jsonRequest(`http://localhost/api/seller/orders/${order1.id}`, {
          method: "PATCH",
          cookie: sellerACookie,
          body: { status: nextStatus },
        }),
        { params: Promise.resolve({ id: order1.id }) },
      );
      expect(res.status).toBe(200);
      expect((await res.json()).order.status).toBe(nextStatus);
    }

    const deliverRes = await patchSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${order1.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: { status: "DELIVERING" },
      }),
      { params: Promise.resolve({ id: order1.id }) },
    );
    expect(deliverRes.status).toBe(200);
    const deliveringOrder = (await deliverRes.json()).order as {
      status: string;
      isSelfDelivered: boolean;
    };
    expect(deliveringOrder.status).toBe("DELIVERING");
    expect(deliveringOrder.isSelfDelivered).toBe(true);

    const completeRes = await patchSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${order1.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: { status: "COMPLETED" },
      }),
      { params: Promise.resolve({ id: order1.id }) },
    );
    expect(completeRes.status).toBe(200);
    expect((await completeRes.json()).order.status).toBe("COMPLETED");

    // Cannot cancel an already COMPLETED Order
    expect(
      (
        await patchSellerOrderById(
          jsonRequest(`http://localhost/api/seller/orders/${order1.id}`, {
            method: "PATCH",
            cookie: sellerACookie,
            body: { status: "CANCELLED" },
          }),
          { params: Promise.resolve({ id: order1.id }) },
        )
      ).status,
    ).toBe(409);

    // Cancel ghost Order -> CANCELLED; cannot mark CANCELLED as PAID or reopen
    const cancelRes = await patchSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${order2.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: { status: "CANCELLED" },
      }),
      { params: Promise.resolve({ id: order2.id }) },
    );
    expect(cancelRes.status).toBe(200);
    expect((await cancelRes.json()).order.status).toBe("CANCELLED");

    expect(
      (
        await patchSellerOrderById(
          jsonRequest(`http://localhost/api/seller/orders/${order2.id}`, {
            method: "PATCH",
            cookie: sellerACookie,
            body: { paymentStatus: "PAID" },
          }),
          { params: Promise.resolve({ id: order2.id }) },
        )
      ).status,
    ).toBe(409);

    expect(
      (
        await patchSellerOrderById(
          jsonRequest(`http://localhost/api/seller/orders/${order2.id}`, {
            method: "PATCH",
            cookie: sellerACookie,
            body: { status: "PREPARING" },
          }),
          { params: Promise.resolve({ id: order2.id }) },
        )
      ).status,
    ).toBe(409);
  });

  it("Slice 2: Seller can toggle UNPAID/PAID and changes reflect in both Seller list/filter and public tracking", async () => {
    const { building, sellerACookie, storeA, prodKopi, varLarge } =
      await setupOrderActors();

    const order = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeA.id,
      productId: prodKopi.id,
      variantId: varLarge.id,
    });

    const paidRes = await patchSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${order.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: { paymentStatus: "PAID" },
      }),
      { params: Promise.resolve({ id: order.id }) },
    );
    expect(paidRes.status).toBe(200);
    expect((await paidRes.json()).order.paymentStatus).toBe("PAID");

    const listPending = await getSellerOrders(
      jsonRequest("http://localhost/api/seller/orders?status=PENDING", {
        method: "GET",
        cookie: sellerACookie,
      }),
    );
    expect(listPending.status).toBe(200);
    const listBody = (await listPending.json()) as {
      orders: Array<{ id: string; paymentStatus: string }>;
      counts: Record<string, number>;
    };
    expect(listBody.orders).toHaveLength(1);
    expect(listBody.orders[0].paymentStatus).toBe("PAID");
    expect(listBody.counts.PENDING).toBe(1);

    const publicTrack = await getPublicOrderByToken(
      jsonRequest(
        `http://localhost/api/public/orders/${order.trackingToken}`,
        { method: "GET" },
      ),
      { params: Promise.resolve({ trackingToken: order.trackingToken }) },
    );
    expect(publicTrack.status).toBe(200);
    expect((await publicTrack.json()).order.paymentStatus).toBe("PAID");
  });

  it("Slice 3: enforces strict cross-Store isolation and RBAC on Seller Order routes", async () => {
    const {
      superCookie,
      platformCookie,
      courierCookie,
      building,
      sellerACookie,
      storeA,
      prodKopi,
      varLarge,
      sellerBCookie,
      storeB,
      prodSoto,
      sellerNoStoreCookie,
    } = await setupOrderActors();

    const orderA = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeA.id,
      productId: prodKopi.id,
      variantId: varLarge.id,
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
    for (const cookie of [superCookie, platformCookie, courierCookie]) {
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

  it("Slice 4: Seller can still complete in-flight Orders when Platform Admin deactivates Store and Building while new Orders are blocked", async () => {
    const {
      platformCookie,
      building,
      sellerACookie,
      storeA,
      prodKopi,
      varLarge,
    } = await setupOrderActors();

    const inFlightOrder = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeA.id,
      productId: prodKopi.id,
      variantId: varLarge.id,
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
          buyerWhatsapp: "081299990000",
          deliveryPoint: "Lobby",
          latitude: -6.22,
          longitude: 106.82,
          lines: [
            { productId: prodKopi.id, variantId: varLarge.id, quantity: 1 },
          ],
        },
      }),
    );
    expect(blockedNewOrder.status).toBe(404);

    // Seller STILL sees the in-flight Order and completes it through self-delivery + Paid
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

    for (const body of [
      { status: "PREPARING" },
      { status: "READY" },
      { status: "DELIVERING" },
      { status: "COMPLETED", paymentStatus: "PAID" },
    ]) {
      const res = await patchSellerOrderById(
        jsonRequest(`http://localhost/api/seller/orders/${inFlightOrder.id}`, {
          method: "PATCH",
          cookie: sellerACookie,
          body,
        }),
        { params: Promise.resolve({ id: inFlightOrder.id }) },
      );
      expect(res.status).toBe(200);
    }

    const finalOrder = (await (
      await getSellerOrderById(
        jsonRequest(`http://localhost/api/seller/orders/${inFlightOrder.id}`, {
          method: "GET",
          cookie: sellerACookie,
        }),
        { params: Promise.resolve({ id: inFlightOrder.id }) },
      )
    ).json()) as {
      order: { status: string; paymentStatus: string; isSelfDelivered: boolean };
    };
    expect(finalOrder.order.status).toBe("COMPLETED");
    expect(finalOrder.order.paymentStatus).toBe("PAID");
    expect(finalOrder.order.isSelfDelivered).toBe(true);
  });

  it("Slice 5: cancels already-PAID active Order cleanly and enforces Courier ownership guards against self-delivery overrides", async () => {
    const { building, sellerACookie, storeA, prodKopi, varLarge } =
      await setupOrderActors();

    // Paid active Order can be cancelled without toggling back to Unpaid first
    const paidOrder = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeA.id,
      productId: prodKopi.id,
      variantId: varLarge.id,
      buyerName: "Paid Then Cancel",
    });
    const markPaid = await patchSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${paidOrder.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: { paymentStatus: "PAID" },
      }),
      { params: Promise.resolve({ id: paidOrder.id }) },
    );
    expect(markPaid.status).toBe(200);

    const cancelPaid = await patchSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${paidOrder.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: { status: "CANCELLED" },
      }),
      { params: Promise.resolve({ id: paidOrder.id }) },
    );
    expect(cancelPaid.status).toBe(200);
    expect((await cancelPaid.json()).order.status).toBe("CANCELLED");

    // Courier-claimed Orders block Seller self-delivery READY->DELIVERING and DELIVERING->COMPLETED
    const [courierRow] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, "courier@jarak.id"))
      .limit(1);
    expect(courierRow).toBeDefined();

    const courierOrder = await placeOrder({
      buildingSlug: building.slug,
      storeId: storeA.id,
      productId: prodKopi.id,
      variantId: varLarge.id,
      buyerName: "Courier Assigned Buyer",
    });
    await db
      .update(orders)
      .set({ status: "READY", courierId: courierRow.id })
      .where(eq(orders.id, courierOrder.id));

    expect(
      (
        await patchSellerOrderById(
          jsonRequest(`http://localhost/api/seller/orders/${courierOrder.id}`, {
            method: "PATCH",
            cookie: sellerACookie,
            body: { status: "DELIVERING" },
          }),
          { params: Promise.resolve({ id: courierOrder.id }) },
        )
      ).status,
    ).toBe(409);

    await db
      .update(orders)
      .set({ status: "DELIVERING", isSelfDelivered: false })
      .where(eq(orders.id, courierOrder.id));

    expect(
      (
        await patchSellerOrderById(
          jsonRequest(`http://localhost/api/seller/orders/${courierOrder.id}`, {
            method: "PATCH",
            cookie: sellerACookie,
            body: { status: "COMPLETED" },
          }),
          { params: Promise.resolve({ id: courierOrder.id }) },
        )
      ).status,
    ).toBe(409);
  });
});
