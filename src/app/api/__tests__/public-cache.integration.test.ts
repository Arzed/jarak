import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  GET as getAdminBuildings,
  POST as postAdminBuilding,
} from "@/app/api/admin/buildings/route";
import { PATCH as patchAdminBuilding } from "@/app/api/admin/buildings/[id]/route";
import { PATCH as patchAdminStore } from "@/app/api/admin/stores/[id]/route";
import { POST as postAdminUser } from "@/app/api/admin/users/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { POST as postRegisterSeller } from "@/app/api/auth/register-seller/route";
import { GET as getActiveBuildings } from "@/app/api/buildings/active/route";
import { GET as getPublicBuilding } from "@/app/api/public/buildings/[slug]/route";
import { GET as getPublicStoreCatalog } from "@/app/api/public/buildings/[slug]/stores/[storeId]/route";
import { POST as postPublicOrder } from "@/app/api/public/orders/route";
import { POST as postCategory } from "@/app/api/seller/categories/route";
import { PATCH as patchSellerOrderById } from "@/app/api/seller/orders/[id]/route";
import { PATCH as patchProduct } from "@/app/api/seller/products/[id]/route";
import { POST as postVariant } from "@/app/api/seller/products/[id]/variants/route";
import { POST as postProduct } from "@/app/api/seller/products/route";
import {
  PATCH as patchSellerStore,
  POST as postSellerStore,
} from "@/app/api/seller/store/route";
import type { AppDb } from "@/db";
import { buildings, products } from "@/db/schema";
import { seedSuperAdmin } from "@/db/seed-super-admin";
import { createTestDb, extractCookieHeader, jsonRequest } from "@/test/db";

describe("Server-Side Public Buyer Data Cache & On-Demand Tag Revalidation", () => {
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

  it("caches public Building, Store/bestseller, and Catalog queries while invalidating on Admin/Seller/Order mutations and keeping Admin reads live", async () => {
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
          name: "Platform Ops",
          email: "ops@jarak.id",
          password: "password123",
          role: "PLATFORM_ADMIN",
        },
      }),
    );
    const adminCookie = await loginAs("ops@jarak.id", "password123");

    const buildingRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: adminCookie,
        body: {
          name: "Menara Cache",
          slug: "menara-cache",
          address: "Jl. Cache No. 1",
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

    const regSeller = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller Cache",
          email: "seller-cache@jarak.id",
          password: "password123",
        },
      }),
    );
    const sellerCookie = extractCookieHeader(regSeller);

    const storeRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: sellerCookie,
        body: {
          buildingId: building.id,
          name: "Warung Cache",
          whatsappNumber: "081288887777",
          deliveryFee: 0,
        },
      }),
    );
    const store = (await storeRes.json()).store as { id: string };
    await patchAdminStore(
      jsonRequest(`http://localhost/api/admin/stores/${store.id}`, {
        method: "PATCH",
        cookie: adminCookie,
        body: { isActive: true },
      }),
      { params: Promise.resolve({ id: store.id }) },
    );

    const prodARes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: sellerCookie,
        body: { name: "Ayam Bakar", basePrice: 20000, isAvailable: true },
      }),
    );
    const prodA = (await prodARes.json()).product as { id: string };

    const prodBRes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: sellerCookie,
        body: { name: "Soto Betawi", basePrice: 25000, isAvailable: true },
      }),
    );
    const prodB = (await prodBRes.json()).product as { id: string };

    // 1. Prime Building list cache, mutate DB directly -> public endpoint serves cached name while Admin endpoint stays live
    const initialPublicBuildings = (await (await getActiveBuildings()).json())
      .buildings as Array<{ name: string }>;
    expect(initialPublicBuildings[0].name).toBe("Menara Cache");

    await db
      .update(buildings)
      .set({ name: "Direct DB Change" })
      .where(eq(buildings.id, building.id));

    const cachedPublicBuildings = (await (await getActiveBuildings()).json())
      .buildings as Array<{ name: string }>;
    expect(cachedPublicBuildings[0].name).toBe("Menara Cache");

    const liveAdminBuildings = (
      await (
        await getAdminBuildings(
          jsonRequest("http://localhost/api/admin/buildings", {
            method: "GET",
            cookie: adminCookie,
          }),
        )
      ).json()
    ).buildings as Array<{ name: string }>;
    expect(liveAdminBuildings[0].name).toBe("Direct DB Change");

    // Admin PATCH invalidates public Building cache immediately
    await patchAdminBuilding(
      jsonRequest(`http://localhost/api/admin/buildings/${building.id}`, {
        method: "PATCH",
        cookie: adminCookie,
        body: { name: "Menara Segar" },
      }),
      { params: Promise.resolve({ id: building.id }) },
    );

    const refreshedPublicBuildings = (await (await getActiveBuildings()).json())
      .buildings as Array<{ name: string }>;
    expect(refreshedPublicBuildings[0].name).toBe("Menara Segar");

    // 2. Prime Store catalog cache, mutate Product directly -> cached price persists until Seller PATCH invalidates it
    const initialCatalog = (
      await (
        await getPublicStoreCatalog(
          new Request(
            `http://localhost/api/public/buildings/${building.slug}/stores/${store.id}`,
          ),
          {
            params: Promise.resolve({
              slug: building.slug,
              storeId: store.id,
            }),
          },
        )
      ).json()
    ).products as Array<{ id: string; basePrice: number }>;
    expect(initialCatalog.find((p) => p.id === prodA.id)?.basePrice).toBe(20000);

    await db
      .update(products)
      .set({ basePrice: 99000 })
      .where(eq(products.id, prodA.id));

    const cachedCatalog = (
      await (
        await getPublicStoreCatalog(
          new Request(
            `http://localhost/api/public/buildings/${building.slug}/stores/${store.id}`,
          ),
          {
            params: Promise.resolve({
              slug: building.slug,
              storeId: store.id,
            }),
          },
        )
      ).json()
    ).products as Array<{ id: string; basePrice: number }>;
    expect(cachedCatalog.find((p) => p.id === prodA.id)?.basePrice).toBe(20000);

    await patchProduct(
      jsonRequest(`http://localhost/api/seller/products/${prodA.id}`, {
        method: "PATCH",
        cookie: sellerCookie,
        body: { basePrice: 22000 },
      }),
      { params: Promise.resolve({ id: prodA.id }) },
    );

    const refreshedCatalog = (
      await (
        await getPublicStoreCatalog(
          new Request(
            `http://localhost/api/public/buildings/${building.slug}/stores/${store.id}`,
          ),
          {
            params: Promise.resolve({
              slug: building.slug,
              storeId: store.id,
            }),
          },
        )
      ).json()
    ).products as Array<{ id: string; basePrice: number }>;
    expect(refreshedCatalog.find((p) => p.id === prodA.id)?.basePrice).toBe(
      22000,
    );

    // 3. Prime Building stores / bestsellers cache, place & cancel Order + mutate Category/Variant/Store open status
    const beforeOrder = (
      await (
        await getPublicBuilding(
          new Request(`http://localhost/api/public/buildings/${building.slug}`),
          { params: Promise.resolve({ slug: building.slug }) },
        )
      ).json()
    ).stores as Array<{ isOpen: boolean; topProducts: Array<{ name: string }> }>;
    expect(beforeOrder[0].topProducts.map((p) => p.name)).toEqual([
      "Ayam Bakar",
      "Soto Betawi",
    ]);

    const orderRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          buildingSlug: building.slug,
          storeId: store.id,
          buyerName: "Buyer Cache",
          deliveryPoint: "Lantai 2",
          latitude: -6.22,
          longitude: 106.82,
          lines: [{ productId: prodB.id, quantity: 4 }],
        },
      }),
    );
    expect(orderRes.status).toBe(201);
    const createdOrderId = (await orderRes.json()).order.id as string;

    const afterOrder = (
      await (
        await getPublicBuilding(
          new Request(`http://localhost/api/public/buildings/${building.slug}`),
          { params: Promise.resolve({ slug: building.slug }) },
        )
      ).json()
    ).stores as Array<{ isOpen: boolean; topProducts: Array<{ name: string }> }>;
    expect(afterOrder[0].topProducts.map((p) => p.name)).toEqual([
      "Soto Betawi",
      "Ayam Bakar",
    ]);

    // Cancelling the Order invalidates bestsellers cache immediately
    await patchSellerOrderById(
      jsonRequest(`http://localhost/api/seller/orders/${createdOrderId}`, {
        method: "PATCH",
        cookie: sellerCookie,
        body: { status: "CANCELLED" },
      }),
      { params: Promise.resolve({ id: createdOrderId }) },
    );
    const afterCancel = (
      await (
        await getPublicBuilding(
          new Request(`http://localhost/api/public/buildings/${building.slug}`),
          { params: Promise.resolve({ slug: building.slug }) },
        )
      ).json()
    ).stores as Array<{ isOpen: boolean; topProducts: Array<{ name: string }> }>;
    expect(afterCancel[0].topProducts.map((p) => p.name)).toEqual([
      "Ayam Bakar",
      "Soto Betawi",
    ]);

    // Category, Variant, and Store open/close mutations invalidate Store catalog & Building stores caches
    await postCategory(
      jsonRequest("http://localhost/api/seller/categories", {
        method: "POST",
        cookie: sellerCookie,
        body: { name: "Favorit" },
      }),
    );
    await postVariant(
      jsonRequest(`http://localhost/api/seller/products/${prodA.id}/variants`, {
        method: "POST",
        cookie: sellerCookie,
        body: { name: "Jumbo", price: 32000, isAvailable: true },
      }),
      { params: Promise.resolve({ id: prodA.id }) },
    );
    await patchSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "PATCH",
        cookie: sellerCookie,
        body: { isOpen: false },
      }),
    );

    const afterStoreClose = (
      await (
        await getPublicBuilding(
          new Request(`http://localhost/api/public/buildings/${building.slug}`),
          { params: Promise.resolve({ slug: building.slug }) },
        )
      ).json()
    ).stores as Array<{ isOpen: boolean }>;
    expect(afterStoreClose[0].isOpen).toBe(false);

    const afterCatalogMutations = (await (
      await getPublicStoreCatalog(
        new Request(
          `http://localhost/api/public/buildings/${building.slug}/stores/${store.id}`,
        ),
        {
          params: Promise.resolve({
            slug: building.slug,
            storeId: store.id,
          }),
        },
      )
    ).json()) as {
      categories: Array<{ name: string }>;
      products: Array<{ id: string; variants: Array<{ name: string }> }>;
    };
    expect(afterCatalogMutations.categories.map((c) => c.name)).toContain(
      "Favorit",
    );
    expect(
      afterCatalogMutations.products
        .find((p) => p.id === prodA.id)
        ?.variants.map((v) => v.name),
    ).toContain("Jumbo");
  });
});
