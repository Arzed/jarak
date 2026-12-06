import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postAdminBuilding } from "@/app/api/admin/buildings/route";
import { PATCH as patchAdminBuilding } from "@/app/api/admin/buildings/[id]/route";
import { PATCH as patchAdminStore } from "@/app/api/admin/stores/[id]/route";
import { POST as postAdminUser } from "@/app/api/admin/users/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { POST as postRegisterSeller } from "@/app/api/auth/register-seller/route";
import { POST as postPublicOrder } from "@/app/api/public/orders/route";
import { GET as getSellerOrderById } from "@/app/api/seller/orders/[id]/route";
import {
  DELETE as deleteProduct,
  PATCH as patchProduct,
} from "@/app/api/seller/products/[id]/route";
import { POST as postProduct } from "@/app/api/seller/products/route";
import { PATCH as patchVariant } from "@/app/api/seller/products/[id]/variants/[variantId]/route";
import { POST as postVariant } from "@/app/api/seller/products/[id]/variants/route";
import {
  PATCH as patchSellerStore,
  POST as postSellerStore,
} from "@/app/api/seller/store/route";
import type { AppDb } from "@/db";
import { seedSuperAdmin } from "@/db/seed-super-admin";
import { createTestDb, extractCookieHeader, jsonRequest } from "@/test/db";

describe("Strict-Geofence Order Checkout, Snapshot Immutability, & Simplified WhatsApp Handoff API integration", () => {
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

  async function seedCheckoutFixture() {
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
          name: "Menara T6",
          slug: "menara-t6",
          address: "Jl. Sudirman No. 6",
          latitude: -6.22,
          longitude: 106.82,
          radiusMeters: 200,
        },
      }),
    );
    const building = (await buildingRes.json()).building as {
      id: string;
      slug: string;
      latitude: number;
      longitude: number;
    };

    const inactiveBuildingRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Building Nonaktif",
          slug: "building-off",
          address: "Jl. Off No. 1",
          latitude: -6.22,
          longitude: 106.82,
          radiusMeters: 200,
        },
      }),
    );
    const inactiveBuilding = (await inactiveBuildingRes.json()).building as {
      id: string;
      slug: string;
    };
    await patchAdminBuilding(
      jsonRequest(`http://localhost/api/admin/buildings/${inactiveBuilding.id}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { isActive: false },
      }),
      { params: Promise.resolve({ id: inactiveBuilding.id }) },
    );

    // Store A: Active + Open
    const regA = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller T6 A",
          email: "seller-t6-a@jarak.id",
          password: "password123",
        },
      }),
    );
    const cookieA = extractCookieHeader(regA);
    const storeARes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: cookieA,
        body: {
          buildingId: building.id,
          name: "Kopi T6",
          whatsappNumber: "081266661111",
          deliveryFee: 2500,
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
        cookie: cookieA,
        body: {
          name: "Es Kopi Susu",
          basePrice: 18000,
          isAvailable: true,
        },
      }),
    );
    const prodKopi = (await kopiRes.json()).product as { id: string };

    const varRegRes = await postVariant(
      jsonRequest(`http://localhost/api/seller/products/${prodKopi.id}/variants`, {
        method: "POST",
        cookie: cookieA,
        body: { name: "Regular", price: 18000, isAvailable: true },
      }),
      { params: Promise.resolve({ id: prodKopi.id }) },
    );
    const varRegular = (await varRegRes.json()).variant as { id: string };

    const varSoldRes = await postVariant(
      jsonRequest(`http://localhost/api/seller/products/${prodKopi.id}/variants`, {
        method: "POST",
        cookie: cookieA,
        body: { name: "Large", price: 24000, isAvailable: false },
      }),
      { params: Promise.resolve({ id: prodKopi.id }) },
    );
    const varLargeSoldOut = (await varSoldRes.json()).variant as { id: string };

    const rotiRes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: cookieA,
        body: {
          name: "Roti Bakar",
          basePrice: 15000,
          isAvailable: true,
        },
      }),
    );
    const prodRoti = (await rotiRes.json()).product as { id: string };

    const habisRes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: cookieA,
        body: {
          name: "Matcha Habis",
          basePrice: 22000,
          isAvailable: false,
        },
      }),
    );
    const prodHabis = (await habisRes.json()).product as { id: string };

    // Store B: Active + Closed
    const regB = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller T6 B",
          email: "seller-t6-b@jarak.id",
          password: "password123",
        },
      }),
    );
    const cookieB = extractCookieHeader(regB);
    const storeBRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: cookieB,
        body: {
          buildingId: building.id,
          name: "Warung Tutup",
          whatsappNumber: "081266662222",
          deliveryFee: 0,
        },
      }),
    );
    const storeClosed = (await storeBRes.json()).store as { id: string };
    await adminApiActivateStore(platformCookie, storeClosed.id);
    await patchSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "PATCH",
        cookie: cookieB,
        body: { isOpen: false },
      }),
    );
    const closedProdRes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: cookieB,
        body: { name: "Nasi Tutup", basePrice: 20000, isAvailable: true },
      }),
    );
    const prodClosed = (await closedProdRes.json()).product as { id: string };

    // Store C: Inactive
    const regC = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller T6 C",
          email: "seller-t6-c@jarak.id",
          password: "password123",
        },
      }),
    );
    const cookieC = extractCookieHeader(regC);
    const storeCRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: cookieC,
        body: {
          buildingId: building.id,
          name: "Kios Nonaktif",
          whatsappNumber: "081266663333",
          deliveryFee: 0,
        },
      }),
    );
    const storeInactive = (await storeCRes.json()).store as { id: string };

    return {
      cookieA,
      building,
      inactiveBuilding,
      storeA,
      storeClosed,
      storeInactive,
      prodKopi,
      varRegular,
      varLargeSoldOut,
      prodRoti,
      prodHabis,
      prodClosed,
    };
  }

  async function adminApiActivateStore(platformCookie: string, storeId: string) {
    const res = await patchAdminStore(
      jsonRequest(`http://localhost/api/admin/stores/${storeId}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { isActive: true },
      }),
      { params: Promise.resolve({ id: storeId }) },
    );
    expect(res.status).toBe(200);
  }

  it("Slice 1: rejects missing coords, outside-radius coords, Inactive Building/Store, and Closed Store", async () => {
    const {
      building,
      inactiveBuilding,
      storeA,
      storeClosed,
      storeInactive,
      prodRoti,
      prodClosed,
    } = await seedCheckoutFixture();

    // Missing coordinates -> 400
    const missingCoords = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          buildingSlug: building.slug,
          storeId: storeA.id,
          buyerName: "Andi",
          deliveryPoint: "Lantai 5",
          lines: [{ productId: prodRoti.id, quantity: 1 }],
        },
      }),
    );
    expect(missingCoords.status).toBe(400);

    // Outside radius (~1.1 km north) -> 403
    const outsideRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          buildingSlug: building.slug,
          storeId: storeA.id,
          buyerName: "Andi",
          deliveryPoint: "Lantai 5",
          latitude: -6.21,
          longitude: 106.82,
          lines: [{ productId: prodRoti.id, quantity: 1 }],
        },
      }),
    );
    expect(outsideRes.status).toBe(403);

    // Inactive Building -> 404
    const inactiveBuildingRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          buildingSlug: inactiveBuilding.slug,
          storeId: storeA.id,
          buyerName: "Andi",
          deliveryPoint: "Lantai 5",
          latitude: -6.22,
          longitude: 106.82,
          lines: [{ productId: prodRoti.id, quantity: 1 }],
        },
      }),
    );
    expect(inactiveBuildingRes.status).toBe(404);

    // Inactive Store -> 404
    const inactiveStoreRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          buildingSlug: building.slug,
          storeId: storeInactive.id,
          buyerName: "Andi",
          deliveryPoint: "Lantai 5",
          latitude: -6.22,
          longitude: 106.82,
          lines: [{ productId: prodRoti.id, quantity: 1 }],
        },
      }),
    );
    expect(inactiveStoreRes.status).toBe(404);

    // Closed Store -> 409
    const closedStoreRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          buildingSlug: building.slug,
          storeId: storeClosed.id,
          buyerName: "Andi",
          deliveryPoint: "Lantai 5",
          latitude: -6.22,
          longitude: 106.82,
          lines: [{ productId: prodClosed.id, quantity: 1 }],
        },
      }),
    );
    expect(closedStoreRes.status).toBe(409);
  });

  it("Slice 2: validates Product/Variant availability and preserves immutable Order snapshots when catalog changes or deletes", async () => {
    const {
      cookieA,
      building,
      storeA,
      prodKopi,
      varRegular,
      varLargeSoldOut,
      prodRoti,
      prodHabis,
      prodClosed,
    } = await seedCheckoutFixture();

    const basePayload = {
      buildingSlug: building.slug,
      storeId: storeA.id,
      buyerName: "Budi Santoso",
      deliveryPoint: "Lobby Resepsionis Lt. 1",
      latitude: -6.2202,
      longitude: 106.82,
    };

    // Foreign Product -> 400
    const foreignRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          ...basePayload,
          lines: [{ productId: prodClosed.id, quantity: 1 }],
        },
      }),
    );
    expect(foreignRes.status).toBe(400);

    // Unavailable Product -> 409
    const unavailProdRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          ...basePayload,
          lines: [{ productId: prodHabis.id, quantity: 1 }],
        },
      }),
    );
    expect(unavailProdRes.status).toBe(409);

    // Missing variantId when variants exist -> 400
    const missingVarRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          ...basePayload,
          lines: [{ productId: prodKopi.id, quantity: 1 }],
        },
      }),
    );
    expect(missingVarRes.status).toBe(400);

    // Unavailable Product Variant -> 409
    const unavailVarRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          ...basePayload,
          lines: [
            {
              productId: prodKopi.id,
              variantId: varLargeSoldOut.id,
              quantity: 1,
            },
          ],
        },
      }),
    );
    expect(unavailVarRes.status).toBe(409);

    // Valid checkout with variant line + base-price line + notes
    const createRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          ...basePayload,
          notes: "Tolong antar sebelum jam 1 siang",
          lines: [
            {
              productId: prodKopi.id,
              variantId: varRegular.id,
              quantity: 2,
              notes: "Es sedikit",
            },
            {
              productId: prodRoti.id,
              quantity: 1,
            },
          ],
        },
      }),
    );
    expect(createRes.status).toBe(201);
    const createdBody = (await createRes.json()) as {
      order: {
        id: string;
        orderCode: string;
        status: string;
        paymentStatus: string;
        subtotal: number;
        deliveryFee: number;
        total: number;
        lines: Array<{
          productNameSnapshot: string;
          variantNameSnapshot: string | null;
          unitPriceSnapshot: number;
          quantity: number;
          lineSubtotal: number;
          notes: string | null;
        }>;
      };
    };

    expect(createdBody.order.status).toBe("PENDING");
    expect(createdBody.order.paymentStatus).toBe("UNPAID");
    expect(createdBody.order.subtotal).toBe(18000 * 2 + 15000);
    expect(createdBody.order.deliveryFee).toBe(2500);
    expect(createdBody.order.total).toBe(53500);

    // Mutate price & name, then delete original Products in Seller catalog
    await patchVariant(
      jsonRequest(
        `http://localhost/api/seller/products/${prodKopi.id}/variants/${varRegular.id}`,
        {
          method: "PATCH",
          cookie: cookieA,
          body: { name: "Renamed Var", price: 99000 },
        },
      ),
      { params: Promise.resolve({ id: prodKopi.id, variantId: varRegular.id }) },
    );
    await patchProduct(
      jsonRequest(`http://localhost/api/seller/products/${prodRoti.id}`, {
        method: "PATCH",
        cookie: cookieA,
        body: { name: "Roti Baru", basePrice: 50000 },
      }),
      { params: Promise.resolve({ id: prodRoti.id }) },
    );
    await deleteProduct(
      jsonRequest(`http://localhost/api/seller/products/${prodKopi.id}`, {
        method: "DELETE",
        cookie: cookieA,
      }),
      { params: Promise.resolve({ id: prodKopi.id }) },
    );

    // Seller Order detail still reflects original immutable snapshot prices & names
    const sellerOrderRes = await getSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${createdBody.order.id}`, {
        method: "GET",
        cookie: cookieA,
      }),
      { params: Promise.resolve({ id: createdBody.order.id }) },
    );
    expect(sellerOrderRes.status).toBe(200);
    const savedOrder = (await sellerOrderRes.json()).order as typeof createdBody.order;
    expect(savedOrder.subtotal).toBe(51000);
    expect(savedOrder.total).toBe(53500);
    expect(savedOrder.lines).toEqual([
      expect.objectContaining({
        productNameSnapshot: "Es Kopi Susu",
        variantNameSnapshot: "Regular",
        unitPriceSnapshot: 18000,
        quantity: 2,
        lineSubtotal: 36000,
        notes: "Es sedikit",
      }),
      expect.objectContaining({
        productNameSnapshot: "Roti Bakar",
        variantNameSnapshot: null,
        unitPriceSnapshot: 15000,
        quantity: 1,
        lineSubtotal: 15000,
        notes: null,
      }),
    ]);
  });

  it("Slice 3: builds simplified wa.me Seller link with updated template and persists client-supplied orderCode", async () => {
    const { building, storeA, prodRoti } = await seedCheckoutFixture();
    const clientOrderCode = "JRK-261206-ABCD";

    const createRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          orderCode: clientOrderCode,
          buildingSlug: building.slug,
          storeId: storeA.id,
          buyerName: "Siti Rahma",
          deliveryPoint: "Ruang Rapat 3B",
          notes: "Kirim cepat ya",
          latitude: -6.22,
          longitude: 106.82,
          lines: [{ productId: prodRoti.id, quantity: 2, notes: "Tanpa keju" }],
        },
      }),
    );
    expect(createRes.status).toBe(201);

    const payload = (await createRes.json()) as {
      order: { orderCode: string; total: number };
      whatsappUrl: string;
    };

    expect(payload.order.orderCode).toBe(clientOrderCode);
    expect(payload.whatsappUrl.startsWith("https://wa.me/6281266661111?text=")).toBe(
      true,
    );

    const parsedWa = new URL(payload.whatsappUrl);
    const decodedText = parsedWa.searchParams.get("text") ?? "";
    expect(decodedText).toContain("Halo *Kopi T6*");
    expect(decodedText).toContain("*Saya pesan:*");
    expect(decodedText).toContain("1. Roti Bakar x2");
    expect(decodedText).toContain("Tanpa keju");
    expect(decodedText).toContain("Total:");
    expect(decodedText).toContain("32.500");
    expect(decodedText).toContain("Ongkir:");
    expect(decodedText).toContain("2.500");
    expect(decodedText).toContain("*Dibayar* COD");
    expect(decodedText).toContain("*Untuk dikirim ke:*");
    expect(decodedText).toContain("Nama: Siti Rahma");
    expect(decodedText).toContain("Building: Menara T6");
    expect(decodedText).toContain("Titik kirim: Ruang Rapat 3B");
    expect(decodedText).toContain("Catatan: Kirim cepat ya");
    expect(decodedText).toContain("Referensi pesanan: http://localhost");
    expect(decodedText).toContain(`ID pesan: ${clientOrderCode}`);
    expect(decodedText).toContain("Link Pesanan: http://localhost/seller/orders");
    expect(decodedText).not.toContain("/track/");
  });
});
