import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postAdminBuilding } from "@/app/api/admin/buildings/route";
import { PATCH as patchAdminStore } from "@/app/api/admin/stores/[id]/route";
import { PATCH as patchAdminUserById } from "@/app/api/admin/users/[id]/route";
import { POST as postAdminUser } from "@/app/api/admin/users/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { GET as getMe } from "@/app/api/auth/me/route";
import { POST as postRegisterSeller } from "@/app/api/auth/register-seller/route";
import { POST as postCourierClaim } from "@/app/api/courier/orders/[id]/claim/route";
import { POST as postCourierComplete } from "@/app/api/courier/orders/[id]/complete/route";
import { POST as postCourierUnclaim } from "@/app/api/courier/orders/[id]/unclaim/route";
import { GET as getCourierOrders } from "@/app/api/courier/orders/route";
import { POST as postPublicOrder } from "@/app/api/public/orders/route";
import { GET as getPublicOrderByToken } from "@/app/api/public/orders/[trackingToken]/route";
import { PATCH as patchSellerCourier } from "@/app/api/seller/couriers/[id]/route";
import {
  GET as getSellerCouriers,
  POST as postSellerCourier,
} from "@/app/api/seller/couriers/route";
import { PATCH as patchSellerOrderById } from "@/app/api/seller/orders/[id]/route";
import { POST as postProduct } from "@/app/api/seller/products/route";
import { POST as postSellerStore } from "@/app/api/seller/store/route";
import type { AppDb } from "@/db";
import { seedSuperAdmin } from "@/db/seed-super-admin";
import { createTestDb, extractCookieHeader, jsonRequest } from "@/test/db";

describe("Store-Owned Courier Accounts, Seller Cascade, & Courier Delivery Queue integration", () => {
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

  async function setupCourierFixture() {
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

    const bRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Menara T8",
          slug: "menara-t8",
          address: "Jl. Pengantaran No. 8",
          latitude: -6.22,
          longitude: 106.82,
          radiusMeters: 200,
        },
      }),
    );
    const building = (await bRes.json()).building as {
      id: string;
      slug: string;
    };

    // Seller A + Store A
    const regA = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller T8 A",
          email: "seller-t8-a@jarak.id",
          password: "password123",
        },
      }),
    );
    const sellerAId = ((await regA.json()) as { user: { id: string } }).user.id;
    const sellerACookie = extractCookieHeader(regA);

    const storeARes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          buildingId: building.id,
          name: "Kopi T8 A",
          whatsappNumber: "081288881111",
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

    const prodARes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: sellerACookie,
        body: { name: "Kopi Hitam", basePrice: 15000, isAvailable: true },
      }),
    );
    const prodA = (await prodARes.json()).product as { id: string };

    // Seller B + Store B
    const regB = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller T8 B",
          email: "seller-t8-b@jarak.id",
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
          name: "Warung T8 B",
          whatsappNumber: "081288882222",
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

    return {
      superCookie,
      building,
      sellerAId,
      sellerACookie,
      storeA,
      prodA,
      sellerBCookie,
      storeB,
    };
  }

  async function createReadyOrder(
    buildingSlug: string,
    storeId: string,
    sellerCookie: string,
    productId: string,
  ) {
    const createOrderRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          buildingSlug,
          storeId,
          buyerName: "Buyer T8",
          buyerWhatsapp: "081344445555",
          deliveryPoint: "Lantai 9 Ruang 9A",
          latitude: -6.22,
          longitude: 106.82,
          lines: [{ productId, quantity: 1 }],
        },
      }),
    );
    expect(createOrderRes.status).toBe(201);
    const order = (await createOrderRes.json()).order as {
      id: string;
      trackingToken: string;
    };

    for (const status of ["PREPARING", "READY"] as const) {
      const patchRes = await patchSellerOrderById(
        jsonRequest(`http://localhost/api/seller/orders/${order.id}`, {
          method: "PATCH",
          cookie: sellerCookie,
          body: { status },
        }),
        { params: Promise.resolve({ id: order.id }) },
      );
      expect(patchRes.status).toBe(200);
    }
    return order;
  }

  it("Slice 1: Seller creates, lists, edits, and deactivates Store Couriers; Courier logs in via email/phone; cross-Store isolated", async () => {
    const { sellerACookie, sellerBCookie } = await setupCourierFixture();

    const createRes = await postSellerCourier(
      jsonRequest("http://localhost/api/seller/couriers", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          name: "Adi Courier",
          email: "adi.courier@jarak.id",
          phone: "081211112222",
          password: "password123",
        },
      }),
    );
    expect(createRes.status).toBe(201);
    const courier = (await createRes.json()).courier as {
      id: string;
      name: string;
      role: string;
      isActive: boolean;
      phone: string | null;
    };
    expect(courier.role).toBe("COURIER");
    expect(courier.phone).toBe("6281211112222");
    expect(courier.isActive).toBe(true);

    // Login via email and normalized phone
    const emailCookie = await loginAs("adi.courier@jarak.id", "password123");
    const phoneCookie = await loginAs("081211112222", "password123");
    expect(
      (
        await getMe(
          jsonRequest("http://localhost/api/auth/me", {
            method: "GET",
            cookie: emailCookie,
          }),
        )
      ).status,
    ).toBe(200);

    // Seller B cannot list or modify Seller A's Courier
    const listB = (await (
      await getSellerCouriers(
        jsonRequest("http://localhost/api/seller/couriers", {
          method: "GET",
          cookie: sellerBCookie,
        }),
      )
    ).json()) as { couriers: unknown[] };
    expect(listB.couriers).toEqual([]);

    expect(
      (
        await patchSellerCourier(
          jsonRequest(`http://localhost/api/seller/couriers/${courier.id}`, {
            method: "PATCH",
            cookie: sellerBCookie,
            body: { name: "Hijacked" },
          }),
          { params: Promise.resolve({ id: courier.id }) },
        )
      ).status,
    ).toBe(404);

    // Seller A edits name and deactivates Courier -> sessions immediately revoked
    const deactRes = await patchSellerCourier(
      jsonRequest(`http://localhost/api/seller/couriers/${courier.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: { name: "Adi Updated", isActive: false },
      }),
      { params: Promise.resolve({ id: courier.id }) },
    );
    expect(deactRes.status).toBe(200);
    expect((await deactRes.json()).courier.isActive).toBe(false);

    expect(
      (
        await getMe(
          jsonRequest("http://localhost/api/auth/me", {
            method: "GET",
            cookie: phoneCookie,
          }),
        )
      ).status,
    ).toBe(401);

    const blockedLogin = await postLogin(
      jsonRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { identifier: "adi.courier@jarak.id", password: "password123" },
      }),
    );
    expect(blockedLogin.status).toBe(403);
  });

  it("Slice 2: Super Admin Seller deactivation cascades Seller -> Store -> Courier and revokes active Courier sessions", async () => {
    const { superCookie, sellerAId, sellerACookie } =
      await setupCourierFixture();

    await postSellerCourier(
      jsonRequest("http://localhost/api/seller/couriers", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          name: "Cascade Courier",
          email: "cascade-courier@jarak.id",
          password: "password123",
        },
      }),
    );
    const courierCookie = await loginAs(
      "cascade-courier@jarak.id",
      "password123",
    );

    const deactSeller = await patchAdminUserById(
      jsonRequest(`http://localhost/api/admin/users/${sellerAId}`, {
        method: "PATCH",
        cookie: superCookie,
        body: { isActive: false },
      }),
      { params: Promise.resolve({ id: sellerAId }) },
    );
    expect(deactSeller.status).toBe(200);

    // Active Courier session revoked immediately (401) & login blocked (403)
    expect(
      (
        await getMe(
          jsonRequest("http://localhost/api/auth/me", {
            method: "GET",
            cookie: courierCookie,
          }),
        )
      ).status,
    ).toBe(401);

    const loginAgain = await postLogin(
      jsonRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: {
          identifier: "cascade-courier@jarak.id",
          password: "password123",
        },
      }),
    );
    expect(loginAgain.status).toBe(403);
  });

  it("Slice 3: enforces atomic concurrent claim, Store isolation, Courier unclaim, and Seller unclaim", async () => {
    const {
      building,
      sellerACookie,
      storeA,
      prodA,
      sellerBCookie,
    } = await setupCourierFixture();

    await postSellerCourier(
      jsonRequest("http://localhost/api/seller/couriers", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          name: "Courier A1",
          email: "a1@jarak.id",
          password: "password123",
        },
      }),
    );
    await postSellerCourier(
      jsonRequest("http://localhost/api/seller/couriers", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          name: "Courier A2",
          email: "a2@jarak.id",
          password: "password123",
        },
      }),
    );
    await postSellerCourier(
      jsonRequest("http://localhost/api/seller/couriers", {
        method: "POST",
        cookie: sellerBCookie,
        body: {
          name: "Courier B1",
          email: "b1@jarak.id",
          password: "password123",
        },
      }),
    );

    const cA1 = await loginAs("a1@jarak.id", "password123");
    const cA2 = await loginAs("a2@jarak.id", "password123");
    const cB1 = await loginAs("b1@jarak.id", "password123");

    const order = await createReadyOrder(
      building.slug,
      storeA.id,
      sellerACookie,
      prodA.id,
    );

    // Store B Courier sees empty queue and gets 404 claiming Store A Order
    const queueB = (await (
      await getCourierOrders(
        jsonRequest("http://localhost/api/courier/orders", {
          method: "GET",
          cookie: cB1,
        }),
      )
    ).json()) as { orders: unknown[] };
    expect(queueB.orders).toEqual([]);

    expect(
      (
        await postCourierClaim(
          jsonRequest(`http://localhost/api/courier/orders/${order.id}/claim`, {
            method: "POST",
            cookie: cB1,
          }),
          { params: Promise.resolve({ id: order.id }) },
        )
      ).status,
    ).toBe(404);

    // Concurrent claims from Courier A1 & A2: strictly one 200 and one 409
    const [res1, res2] = await Promise.all([
      postCourierClaim(
        jsonRequest(`http://localhost/api/courier/orders/${order.id}/claim`, {
          method: "POST",
          cookie: cA1,
        }),
        { params: Promise.resolve({ id: order.id }) },
      ),
      postCourierClaim(
        jsonRequest(`http://localhost/api/courier/orders/${order.id}/claim`, {
          method: "POST",
          cookie: cA2,
        }),
        { params: Promise.resolve({ id: order.id }) },
      ),
    ]);
    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const winnerCookie = res1.status === 200 ? cA1 : cA2;
    const loserCookie = res1.status === 200 ? cA2 : cA1;

    // Loser cannot unclaim winner's task (409)
    expect(
      (
        await postCourierUnclaim(
          jsonRequest(
            `http://localhost/api/courier/orders/${order.id}/unclaim`,
            { method: "POST", cookie: loserCookie },
          ),
          { params: Promise.resolve({ id: order.id }) },
        )
      ).status,
    ).toBe(409);

    // Winner unclaims -> Order returns to READY with courierId = null
    const unclaimRes = await postCourierUnclaim(
      jsonRequest(`http://localhost/api/courier/orders/${order.id}/unclaim`, {
        method: "POST",
        cookie: winnerCookie,
      }),
      { params: Promise.resolve({ id: order.id }) },
    );
    expect(unclaimRes.status).toBe(200);
    const unclaimedOrder = (await unclaimRes.json()).order as {
      status: string;
      courierId: string | null;
    };
    expect(unclaimedOrder.status).toBe("READY");
    expect(unclaimedOrder.courierId).toBeNull();

    // Second Courier now claims, then Seller A unclaims back to READY
    const reclaimRes = await postCourierClaim(
      jsonRequest(`http://localhost/api/courier/orders/${order.id}/claim`, {
        method: "POST",
        cookie: loserCookie,
      }),
      { params: Promise.resolve({ id: order.id }) },
    );
    expect(reclaimRes.status).toBe(200);

    const sellerUnclaim = await patchSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${order.id}`, {
        method: "PATCH",
        cookie: sellerACookie,
        body: { status: "READY" },
      }),
      { params: Promise.resolve({ id: order.id }) },
    );
    expect(sellerUnclaim.status).toBe(200);
    const sellerUnclaimedBody = (await sellerUnclaim.json()).order as {
      status: string;
      courierId: string | null;
    };
    expect(sellerUnclaimedBody.status).toBe("READY");
    expect(sellerUnclaimedBody.courierId).toBeNull();
  });

  it("Slice 4: Courier completes delivery with optional COD Paid flag and syncs public tracking", async () => {
    const { building, sellerACookie, storeA, prodA } =
      await setupCourierFixture();

    await postSellerCourier(
      jsonRequest("http://localhost/api/seller/couriers", {
        method: "POST",
        cookie: sellerACookie,
        body: {
          name: "Courier Complete",
          email: "complete@jarak.id",
          password: "password123",
        },
      }),
    );
    const cCookie = await loginAs("complete@jarak.id", "password123");

    const orderCod = await createReadyOrder(
      building.slug,
      storeA.id,
      sellerACookie,
      prodA.id,
    );
    const orderUnpaid = await createReadyOrder(
      building.slug,
      storeA.id,
      sellerACookie,
      prodA.id,
    );

    // Order 1: claim + complete with markPaid: true
    expect(
      (
        await postCourierClaim(
          jsonRequest(
            `http://localhost/api/courier/orders/${orderCod.id}/claim`,
            { method: "POST", cookie: cCookie },
          ),
          { params: Promise.resolve({ id: orderCod.id }) },
        )
      ).status,
    ).toBe(200);

    const completePaidRes = await postCourierComplete(
      jsonRequest(
        `http://localhost/api/courier/orders/${orderCod.id}/complete`,
        {
          method: "POST",
          cookie: cCookie,
          body: { markPaid: true },
        },
      ),
      { params: Promise.resolve({ id: orderCod.id }) },
    );
    expect(completePaidRes.status).toBe(200);
    const completedPaid = (await completePaidRes.json()).order as {
      status: string;
      paymentStatus: string;
    };
    expect(completedPaid.status).toBe("COMPLETED");
    expect(completedPaid.paymentStatus).toBe("PAID");

    const trackPaid = await getPublicOrderByToken(
      jsonRequest(
        `http://localhost/api/public/orders/${orderCod.trackingToken}`,
        { method: "GET" },
      ),
      { params: Promise.resolve({ trackingToken: orderCod.trackingToken }) },
    );
    expect(trackPaid.status).toBe(200);
    const trackedJson = (await trackPaid.json()).order as {
      status: string;
      paymentStatus: string;
    };
    expect(trackedJson.status).toBe("COMPLETED");
    expect(trackedJson.paymentStatus).toBe("PAID");

    // Order 2: claim + complete with empty body (markPaid omitted -> stays UNPAID)
    expect(
      (
        await postCourierClaim(
          jsonRequest(
            `http://localhost/api/courier/orders/${orderUnpaid.id}/claim`,
            { method: "POST", cookie: cCookie },
          ),
          { params: Promise.resolve({ id: orderUnpaid.id }) },
        )
      ).status,
    ).toBe(200);

    const completeUnpaidRes = await postCourierComplete(
      jsonRequest(
        `http://localhost/api/courier/orders/${orderUnpaid.id}/complete`,
        { method: "POST", cookie: cCookie },
      ),
      { params: Promise.resolve({ id: orderUnpaid.id }) },
    );
    expect(completeUnpaidRes.status).toBe(200);
    const completedUnpaid = (await completeUnpaidRes.json()).order as {
      status: string;
      paymentStatus: string;
    };
    expect(completedUnpaid.status).toBe("COMPLETED");
    expect(completedUnpaid.paymentStatus).toBe("UNPAID");
  });
});
