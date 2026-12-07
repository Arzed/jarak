import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postAdminBuilding } from "@/app/api/admin/buildings/route";
import { PATCH as patchAdminBuilding } from "@/app/api/admin/buildings/[id]/route";
import { PATCH as patchAdminStore } from "@/app/api/admin/stores/[id]/route";
import { POST as postAdminUser } from "@/app/api/admin/users/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { POST as postRegisterSeller } from "@/app/api/auth/register-seller/route";
import { GET as getActiveBuildings } from "@/app/api/buildings/active/route";
import { GET as getPublicBuilding } from "@/app/api/public/buildings/[slug]/route";
import { GET as getPublicStoreCatalogRoute } from "@/app/api/public/buildings/[slug]/stores/[storeId]/route";
import { POST as postPublicOrder } from "@/app/api/public/orders/route";
import { POST as postCategory } from "@/app/api/seller/categories/route";
import { POST as postProduct } from "@/app/api/seller/products/route";
import {
  PATCH as patchSellerStore,
  POST as postSellerStore,
} from "@/app/api/seller/store/route";
import type { AppDb } from "@/db";
import { seedSuperAdmin } from "@/db/seed-super-admin";
import { formatDistanceMeters } from "@/lib/format";
import { isDemoLocationEnabled } from "@/lib/geo/demo-mode";
import {
  evaluateBuildingGeofence,
  haversineDistanceMeters,
  sortBuildingsByDistance,
} from "@/lib/geo/haversine";
import { createTestDb, extractCookieHeader, jsonRequest } from "@/test/db";

describe("Buyer QR/GPS Discovery, Geofence Check, & Read-Only Browsing integration", () => {
  let db: AppDb;
  let cleanup: () => Promise<void>;
  const origDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE;
  const origDemoPublic = process.env.NEXT_PUBLIC_ENABLE_DEMO_LOCATION;
  const origDemoServer = process.env.ENABLE_DEMO_LOCATION;

  beforeEach(async () => {
    const testCtx = await createTestDb();
    db = testCtx.db;
    cleanup = testCtx.cleanup;
  });

  afterEach(async () => {
    if (origDemoMode === undefined) {
      delete process.env.NEXT_PUBLIC_DEMO_MODE;
    } else {
      process.env.NEXT_PUBLIC_DEMO_MODE = origDemoMode;
    }
    if (origDemoPublic === undefined) {
      delete process.env.NEXT_PUBLIC_ENABLE_DEMO_LOCATION;
    } else {
      process.env.NEXT_PUBLIC_ENABLE_DEMO_LOCATION = origDemoPublic;
    }
    if (origDemoServer === undefined) {
      delete process.env.ENABLE_DEMO_LOCATION;
    } else {
      process.env.ENABLE_DEMO_LOCATION = origDemoServer;
    }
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

  async function seedDiscoveryFixture() {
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

    // Near building (~-6.2200, 106.8200, radius 200 m)
    const bNearRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Menara Dekat",
          slug: "menara-dekat",
          address: "Jl. Sudirman No. 1",
          latitude: -6.22,
          longitude: 106.82,
          radiusMeters: 200,
        },
      }),
    );
    const nearBuilding = (await bNearRes.json()).building as { id: string };

    // Far building (~-6.1800, 106.8200, ~4.4 km north)
    const bFarRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Gedung Jauh",
          slug: "gedung-jauh",
          address: "Jl. Thamrin No. 99",
          latitude: -6.18,
          longitude: 106.82,
          radiusMeters: 200,
        },
      }),
    );
    const farBuilding = (await bFarRes.json()).building as { id: string };

    // Inactive building (must never appear publicly)
    const bInactiveRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Gedung Nonaktif",
          slug: "gedung-nonaktif",
          address: "Jl. Mati No. 0",
          latitude: -6.2201,
          longitude: 106.8201,
          radiusMeters: 200,
        },
      }),
    );
    const inactiveBuilding = (await bInactiveRes.json()).building as {
      id: string;
    };
    await patchAdminBuilding(
      jsonRequest(`http://localhost/api/admin/buildings/${inactiveBuilding.id}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { isActive: false },
      }),
      { params: Promise.resolve({ id: inactiveBuilding.id }) },
    );

    // Store 1: Active + Open with categories, products, variants
    const regOpen = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller Open",
          email: "seller-open@jarak.id",
          password: "password123",
        },
      }),
    );
    const openCookie = extractCookieHeader(regOpen);
    const storeOpenRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: openCookie,
        body: {
          buildingIds: [nearBuilding.id],
          latitude: -6.22,
          longitude: 106.82,
          name: "Kopi Pagi",
          description: "Kopi susu dan pastry",
          whatsappNumber: "081211111111",
          deliveryFee: 2000,
        },
      }),
    );
    const storeOpen = (await storeOpenRes.json()).store as { id: string };
    await patchAdminStore(
      jsonRequest(`http://localhost/api/admin/stores/${storeOpen.id}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { isActive: true },
      }),
      { params: Promise.resolve({ id: storeOpen.id }) },
    );

    const catDrinkRes = await postCategory(
      jsonRequest("http://localhost/api/seller/categories", {
        method: "POST",
        cookie: openCookie,
        body: { name: "Minuman" },
      }),
    );
    const catDrink = (await catDrinkRes.json()).category as { id: string };

    const catFoodRes = await postCategory(
      jsonRequest("http://localhost/api/seller/categories", {
        method: "POST",
        cookie: openCookie,
        body: { name: "Pastry" },
      }),
    );
    const catFood = (await catFoodRes.json()).category as { id: string };

    const prodKopiRes = await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: openCookie,
        body: {
          name: "Es Kopi Susu",
          description: "Gula aren asli",
          categoryId: catDrink.id,
          basePrice: 18000,
          isAvailable: true,
        },
      }),
    );
    expect(prodKopiRes.status).toBe(201);
    const prodKopi = (await prodKopiRes.json()).product as { id: string };

    await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: openCookie,
        body: {
          name: "Croissant Mentega",
          categoryId: catFood.id,
          basePrice: 22000,
          isAvailable: true,
        },
      }),
    );

    // Store 2: Active + Closed
    const regClosed = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller Closed",
          email: "seller-closed@jarak.id",
          password: "password123",
        },
      }),
    );
    const closedCookie = extractCookieHeader(regClosed);
    const storeClosedRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: closedCookie,
        body: {
          buildingIds: [nearBuilding.id],
          latitude: -6.22,
          longitude: 106.82,
          name: "Warung Siang",
          whatsappNumber: "081222222222",
          deliveryFee: 3000,
        },
      }),
    );
    const storeClosed = (await storeClosedRes.json()).store as { id: string };
    await patchSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "PATCH",
        cookie: closedCookie,
        body: { isOpen: false },
      }),
    );
    await patchAdminStore(
      jsonRequest(`http://localhost/api/admin/stores/${storeClosed.id}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { isActive: true },
      }),
      { params: Promise.resolve({ id: storeClosed.id }) },
    );

    // Store 3: Inactive (must stay hidden everywhere publicly, even on search)
    const regInactive = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller Inactive",
          email: "seller-inactive@jarak.id",
          password: "password123",
        },
      }),
    );
    const inactiveCookie = extractCookieHeader(regInactive);
    const storeInactiveRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: inactiveCookie,
        body: {
          buildingIds: [nearBuilding.id],
          latitude: -6.22,
          longitude: 106.82,
          name: "Kios Belum Aktif",
          whatsappNumber: "081233333333",
          deliveryFee: 1000,
        },
      }),
    );
    const storeInactive = (await storeInactiveRes.json()).store as {
      id: string;
    };
    await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: inactiveCookie,
        body: {
          name: "Es Kopi Rahasia",
          basePrice: 15000,
        },
      }),
    );

    return {
      openCookie,
      nearBuilding,
      farBuilding,
      inactiveBuilding,
      storeOpen,
      storeClosed,
      storeInactive,
      catDrink,
      catFood,
      prodKopi,
    };
  }

  it("Slice 1: Haversine distance, radius boundary check, nearest sorting, formatting, and demo env flag", () => {
    const center = { latitude: -6.22, longitude: 106.82 };
    expect(haversineDistanceMeters(center, center)).toBe(0);

    // ~111 m north (~0.001 deg lat) -> inside 200 m radius
    const insideCoords = { latitude: -6.219, longitude: 106.82 };
    const insideEval = evaluateBuildingGeofence(insideCoords, {
      ...center,
      radiusMeters: 200,
    });
    expect(insideEval.withinRadius).toBe(true);
    expect(insideEval.distanceMeters).toBeGreaterThan(100);
    expect(insideEval.distanceMeters).toBeLessThan(120);

    // ~556 m north (~0.005 deg lat) -> outside 200 m radius
    const outsideCoords = { latitude: -6.215, longitude: 106.82 };
    const outsideEval = evaluateBuildingGeofence(outsideCoords, {
      ...center,
      radiusMeters: 200,
    });
    expect(outsideEval.withinRadius).toBe(false);
    expect(outsideEval.distanceMeters).toBeGreaterThan(500);

    const sorted = sortBuildingsByDistance(
      [
        { name: "Far", latitude: -6.18, longitude: 106.82, radiusMeters: 200 },
        { name: "Near", latitude: -6.22, longitude: 106.82, radiusMeters: 200 },
      ],
      insideCoords,
    );
    expect(sorted.map((b) => b.name)).toEqual(["Near", "Far"]);
    expect(sorted[0].withinRadius).toBe(true);
    expect(sorted[1].withinRadius).toBe(false);

    expect(formatDistanceMeters(150)).toBe("150 m");
    expect(formatDistanceMeters(1450)).toBe("1,5 km");

    delete process.env.NEXT_PUBLIC_DEMO_MODE;
    delete process.env.NEXT_PUBLIC_ENABLE_DEMO_LOCATION;
    delete process.env.ENABLE_DEMO_LOCATION;
    expect(isDemoLocationEnabled()).toBe(false);

    process.env.NEXT_PUBLIC_DEMO_MODE = "true";
    expect(isDemoLocationEnabled()).toBe(true);

    delete process.env.NEXT_PUBLIC_DEMO_MODE;
    process.env.NEXT_PUBLIC_ENABLE_DEMO_LOCATION = "true";
    expect(isDemoLocationEnabled()).toBe(true);
  });

  it("Slice 2: GET /api/buildings/active lists active Buildings and sorts nearest-first when GPS provided", async () => {
    await seedDiscoveryFixture();

    const manualRes = await getActiveBuildings(
      new Request("http://localhost/api/buildings/active"),
    );
    expect(manualRes.status).toBe(200);
    const manualBody = (await manualRes.json()) as {
      buildings: Array<{
        name: string;
        slug: string;
        activeStoreCount: number;
      }>;
    };
    expect(manualBody.buildings.map((b) => b.slug)).toEqual([
      "gedung-jauh",
      "menara-dekat",
    ]);
    expect(manualBody.buildings[1].activeStoreCount).toBe(2);

    const badRes = await getActiveBuildings(
      new Request("http://localhost/api/buildings/active?lat=-6.22"),
    );
    expect(badRes.status).toBe(400);

    const blankRes = await getActiveBuildings(
      new Request("http://localhost/api/buildings/active?lat=%20&lng=%20"),
    );
    expect(blankRes.status).toBe(400);

    const gpsRes = await getActiveBuildings(
      new Request("http://localhost/api/buildings/active?lat=-6.2205&lng=106.82"),
    );
    expect(gpsRes.status).toBe(200);
    const gpsBody = (await gpsRes.json()) as {
      buildings: Array<{
        slug: string;
        distanceMeters: number;
        withinRadius: boolean;
      }>;
    };
    expect(gpsBody.buildings.map((b) => b.slug)).toEqual([
      "menara-dekat",
      "gedung-jauh",
    ]);
    expect(gpsBody.buildings[0].withinRadius).toBe(true);
    expect(gpsBody.buildings[1].withinRadius).toBe(false);
  });

  it("Slice 3: GET /api/public/buildings/[slug] enforces Store visibility, Product/Store search, and geofence", async () => {
    await seedDiscoveryFixture();

    // Inactive or unknown Building -> 404
    expect(
      (
        await getPublicBuilding(
          new Request("http://localhost/api/public/buildings/gedung-nonaktif"),
          { params: Promise.resolve({ slug: "gedung-nonaktif" }) },
        )
      ).status,
    ).toBe(404);

    // Within radius -> shows Active Open + Active Closed ("Tutup"), hides Inactive Store
    const insideRes = await getPublicBuilding(
      new Request(
        "http://localhost/api/public/buildings/menara-dekat?lat=-6.22&lng=106.82",
      ),
      { params: Promise.resolve({ slug: "menara-dekat" }) },
    );
    expect(insideRes.status).toBe(200);
    const insideBody = (await insideRes.json()) as {
      building: { slug: string; radiusMeters: number };
      geofence: {
        distanceMeters: number;
        radiusMeters: number;
        withinRadius: boolean;
      } | null;
      stores: Array<{
        name: string;
        isOpen: boolean;
        sellerId?: unknown;
        whatsappNumber?: unknown;
      }>;
    };
    expect(insideBody.geofence?.withinRadius).toBe(true);
    expect(insideBody.stores.map((s) => s.name)).toEqual([
      "Kopi Pagi",
      "Warung Siang",
    ]);
    expect(insideBody.stores.map((s) => s.isOpen)).toEqual([true, false]);
    expect(insideBody.stores[0].sellerId).toBeUndefined();
    expect(insideBody.stores[0].whatsappNumber).toBe("6281211111111");

    // Outside radius -> geofence.withinRadius is false, catalog still readable
    const outsideRes = await getPublicBuilding(
      new Request(
        "http://localhost/api/public/buildings/menara-dekat?lat=-6.21&lng=106.82",
      ),
      { params: Promise.resolve({ slug: "menara-dekat" }) },
    );
    expect(outsideRes.status).toBe(200);
    const outsideBody = (await outsideRes.json()) as typeof insideBody;
    expect(outsideBody.geofence?.withinRadius).toBe(false);
    expect(outsideBody.stores).toHaveLength(2);

    // Search by Product name ("Es Kopi") matches Kopi Pagi only, NOT Kios Belum Aktif (Inactive)
    const searchRes = await getPublicBuilding(
      new Request(
        "http://localhost/api/public/buildings/menara-dekat?q=Es%20Kopi",
      ),
      { params: Promise.resolve({ slug: "menara-dekat" }) },
    );
    expect(searchRes.status).toBe(200);
    const searchBody = (await searchRes.json()) as {
      stores: Array<{
        name: string;
        matchedProducts: Array<{
          name: string;
          basePrice: number;
          isAvailable: boolean;
        }>;
      }>;
    };
    expect(searchBody.stores.map((s) => s.name)).toEqual(["Kopi Pagi"]);
    expect(searchBody.stores[0].matchedProducts[0]).toMatchObject({
      name: "Es Kopi Susu",
      basePrice: 18000,
      isAvailable: true,
    });
  });

  it("Slice 4: GET /api/public/buildings/[slug]/stores/[storeId] supports category filter, search, and blocks Inactive Stores", async () => {
    const { storeOpen, storeInactive, catDrink } = await seedDiscoveryFixture();

    expect(
      (
        await getPublicStoreCatalogRoute(
          new Request(
            "http://localhost/api/public/buildings/menara-dekat/stores/not-a-uuid",
          ),
          {
            params: Promise.resolve({
              slug: "menara-dekat",
              storeId: "not-a-uuid",
            }),
          },
        )
      ).status,
    ).toBe(400);

    // Inactive store -> 404
    expect(
      (
        await getPublicStoreCatalogRoute(
          new Request(
            `http://localhost/api/public/buildings/menara-dekat/stores/${storeInactive.id}`,
          ),
          {
            params: Promise.resolve({
              slug: "menara-dekat",
              storeId: storeInactive.id,
            }),
          },
        )
      ).status,
    ).toBe(404);

    // Wrong building slug -> 404
    expect(
      (
        await getPublicStoreCatalogRoute(
          new Request(
            `http://localhost/api/public/buildings/gedung-jauh/stores/${storeOpen.id}`,
          ),
          {
            params: Promise.resolve({
              slug: "gedung-jauh",
              storeId: storeOpen.id,
            }),
          },
        )
      ).status,
    ).toBe(404);

    // Full catalog
    const fullRes = await getPublicStoreCatalogRoute(
      new Request(
        `http://localhost/api/public/buildings/menara-dekat/stores/${storeOpen.id}`,
      ),
      {
        params: Promise.resolve({
          slug: "menara-dekat",
          storeId: storeOpen.id,
        }),
      },
    );
    expect(fullRes.status).toBe(200);
    const fullBody = (await fullRes.json()) as {
      store: { name: string; isOpen: boolean };
      categories: Array<{ id: string; name: string }>;
      products: Array<{
        name: string;
        basePrice: number;
        isAvailable: boolean;
      }>;
    };
    expect(fullBody.store.name).toBe("Kopi Pagi");
    expect(fullBody.categories.map((c) => c.name)).toEqual([
      "Minuman",
      "Pastry",
    ]);
    expect(fullBody.products).toHaveLength(2);

    // Category filter -> Minuman returns only Es Kopi Susu
    const filteredRes = await getPublicStoreCatalogRoute(
      new Request(
        `http://localhost/api/public/buildings/menara-dekat/stores/${storeOpen.id}?categoryId=${catDrink.id}`,
      ),
      {
        params: Promise.resolve({
          slug: "menara-dekat",
          storeId: storeOpen.id,
        }),
      },
    );
    expect(filteredRes.status).toBe(200);
    const filteredBody = (await filteredRes.json()) as typeof fullBody;
    expect(filteredBody.products).toEqual([
      expect.objectContaining({
        name: "Es Kopi Susu",
        basePrice: 18000,
        isAvailable: true,
      }),
    ]);
  });

  it("Slice 5: computes top 3 available bestseller Products from recorded Orders with alphabetical fallback", async () => {
    const { openCookie, storeOpen } = await seedDiscoveryFixture();

    const prodDonat = (
      await (
        await postProduct(
          jsonRequest("http://localhost/api/seller/products", {
            method: "POST",
            cookie: openCookie,
            body: { name: "Donat Gula", basePrice: 10000, isAvailable: true },
          }),
        )
      ).json()
    ).product as { id: string };

    const prodTeh = (
      await (
        await postProduct(
          jsonRequest("http://localhost/api/seller/products", {
            method: "POST",
            cookie: openCookie,
            body: { name: "Teh Tarik", basePrice: 14000, isAvailable: true },
          }),
        )
      ).json()
    ).product as { id: string };

    await postProduct(
      jsonRequest("http://localhost/api/seller/products", {
        method: "POST",
        cookie: openCookie,
        body: { name: "Air Habis", basePrice: 5000, isAvailable: false },
      }),
    );

    // Before orders: alphabetical top 3 available Products (excludes Air Habis)
    const initialRes = await getPublicBuilding(
      new Request("http://localhost/api/public/buildings/menara-dekat"),
      { params: Promise.resolve({ slug: "menara-dekat" }) },
    );
    expect(initialRes.status).toBe(200);
    const initialBody = (await initialRes.json()) as {
      stores: Array<{
        id: string;
        whatsappNumber: string;
        topProducts: Array<{
          id: string;
          name: string;
          imageUrl: string | null;
          price: number;
        }>;
      }>;
    };
    const initialStore = initialBody.stores.find((s) => s.id === storeOpen.id);
    expect(initialStore?.whatsappNumber).toBe("6281211111111");
    expect(initialStore?.topProducts.map((p) => p.name)).toEqual([
      "Croissant Mentega",
      "Donat Gula",
      "Es Kopi Susu",
    ]);

    // Order 5x Teh Tarik and 3x Donat Gula
    const orderTehRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          buildingSlug: "menara-dekat",
          storeId: storeOpen.id,
          buyerName: "Buyer Satu",
          deliveryPoint: "Lobby",
          latitude: -6.22,
          longitude: 106.82,
          lines: [{ productId: prodTeh.id, quantity: 5 }],
        },
      }),
    );
    expect(orderTehRes.status).toBe(201);

    const orderDonatRes = await postPublicOrder(
      jsonRequest("http://localhost/api/public/orders", {
        method: "POST",
        body: {
          buildingSlug: "menara-dekat",
          storeId: storeOpen.id,
          buyerName: "Buyer Dua",
          deliveryPoint: "Lobby",
          latitude: -6.22,
          longitude: 106.82,
          lines: [{ productId: prodDonat.id, quantity: 3 }],
        },
      }),
    );
    expect(orderDonatRes.status).toBe(201);

    // After orders: Teh Tarik (#1, qty 5), Donat Gula (#2, qty 3), then alphabetical fallback Croissant Mentega
    const rankedRes = await getPublicBuilding(
      new Request("http://localhost/api/public/buildings/menara-dekat"),
      { params: Promise.resolve({ slug: "menara-dekat" }) },
    );
    expect(rankedRes.status).toBe(200);
    const rankedBody = (await rankedRes.json()) as typeof initialBody;
    const rankedStore = rankedBody.stores.find((s) => s.id === storeOpen.id);
    expect(rankedStore?.topProducts).toEqual([
      expect.objectContaining({ name: "Teh Tarik", price: 14000 }),
      expect.objectContaining({ name: "Donat Gula", price: 10000 }),
      expect.objectContaining({ name: "Croissant Mentega", price: 22000 }),
    ]);
  });

  it("Slice 6: Seller registers a Store across 2 nearby Buildings via GPS, rejects far Building (403), and appears in both Buildings", async () => {
    const { nearBuilding, farBuilding } = await seedDiscoveryFixture();
    const platformCookie = await loginAs("platform@jarak.id", "password123");

    const bNearBRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Menara Dekat Dua",
          slug: "menara-dekat-dua",
          address: "Jl. Sudirman No. 2",
          latitude: -6.2205,
          longitude: 106.8205,
          radiusMeters: 200,
        },
      }),
    );
    expect(bNearBRes.status).toBe(201);
    const nearBuildingB = (await bNearBRes.json()).building as { id: string };

    const regMulti = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Seller Multi",
          email: "seller-multi@jarak.id",
          password: "password123",
        },
      }),
    );
    const multiCookie = extractCookieHeader(regMulti);

    // Rejects including a far Building outside Seller GPS radius -> 403
    const farAttemptRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: multiCookie,
        body: {
          buildingIds: [nearBuilding.id, farBuilding.id],
          latitude: -6.22,
          longitude: 106.82,
          name: "Warung Multi",
          whatsappNumber: "081244445555",
          deliveryFee: 1500,
        },
      }),
    );
    expect(farAttemptRes.status).toBe(403);

    // Accepts 2 nearby Buildings within radius -> 201
    const multiStoreRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: multiCookie,
        body: {
          buildingIds: [nearBuilding.id, nearBuildingB.id],
          latitude: -6.22,
          longitude: 106.82,
          name: "Warung Multi",
          whatsappNumber: "081244445555",
          deliveryFee: 1500,
        },
      }),
    );
    expect(multiStoreRes.status).toBe(201);
    const multiStore = (await multiStoreRes.json()).store as { id: string };

    await patchAdminStore(
      jsonRequest(`http://localhost/api/admin/stores/${multiStore.id}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { isActive: true },
      }),
      { params: Promise.resolve({ id: multiStore.id }) },
    );

    const b1Res = await getPublicBuilding(
      new Request("http://localhost/api/public/buildings/menara-dekat"),
      { params: Promise.resolve({ slug: "menara-dekat" }) },
    );
    expect(b1Res.status).toBe(200);
    const b1Body = (await b1Res.json()) as { stores: Array<{ id: string }> };
    expect(b1Body.stores.some((s) => s.id === multiStore.id)).toBe(true);

    const b2Res = await getPublicBuilding(
      new Request("http://localhost/api/public/buildings/menara-dekat-dua"),
      { params: Promise.resolve({ slug: "menara-dekat-dua" }) },
    );
    expect(b2Res.status).toBe(200);
    const b2Body = (await b2Res.json()) as { stores: Array<{ id: string }> };
    expect(b2Body.stores.some((s) => s.id === multiStore.id)).toBe(true);
  });
});
