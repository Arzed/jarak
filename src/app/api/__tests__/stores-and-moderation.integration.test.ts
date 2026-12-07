import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postAdminBuilding } from "@/app/api/admin/buildings/route";
import { GET as getAdminStores } from "@/app/api/admin/stores/route";
import { PATCH as patchAdminStore } from "@/app/api/admin/stores/[id]/route";
import { POST as postAdminUser } from "@/app/api/admin/users/route";
import { PATCH as patchAdminUserById } from "@/app/api/admin/users/[id]/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { GET as getMe } from "@/app/api/auth/me/route";
import { POST as postRegisterSeller } from "@/app/api/auth/register-seller/route";
import { GET as getActiveBuildings } from "@/app/api/buildings/active/route";
import {
  GET as getSellerStore,
  PATCH as patchSellerStore,
  POST as postSellerStore,
} from "@/app/api/seller/store/route";
import { POST as postUpload } from "@/app/api/uploads/route";
import type { AppDb } from "@/db";
import { seedSuperAdmin } from "@/db/seed-super-admin";
import {
  createInMemoryMediaStorage,
  setMediaStorage,
} from "@/lib/media/storage";
import { createTestDb, extractCookieHeader, jsonRequest } from "@/test/db";

describe("Seller Onboarding, Store Setup, Uploads, & Moderation integration", () => {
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

  async function setupAdminAndBuildings() {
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

    const activeBuildingRes1 = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Tower Alpha",
          address: "Jl. Sudirman No. 1",
          latitude: -6.22,
          longitude: 106.81,
        },
      }),
    );
    const activeBuilding1 = (await activeBuildingRes1.json()).building;

    const activeBuildingRes2 = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Tower Beta",
          address: "Jl. Sudirman No. 2",
          latitude: -6.23,
          longitude: 106.82,
        },
      }),
    );
    const activeBuilding2 = (await activeBuildingRes2.json()).building;

    const inactiveBuildingRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Tower Nonaktif",
          address: "Jl. Sudirman No. 3",
          latitude: -6.24,
          longitude: 106.83,
          isActive: false,
        },
      }),
    );
    const inactiveBuilding = (await inactiveBuildingRes.json()).building;

    return {
      superCookie,
      platformCookie,
      activeBuilding1,
      activeBuilding2,
      inactiveBuilding,
    };
  }

  it("supports Seller self-registration, active Building listing, and 1-Seller-1-Store setup starting Inactive", async () => {
    const { activeBuilding1, inactiveBuilding } =
      await setupAdminAndBuildings();

    // Seller registers via email
    const regRes = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Ani Seller",
          email: "ani@warung.id",
          phone: "081255551111",
          password: "password123",
        },
      }),
    );
    expect(regRes.status).toBe(201);
    const regBody = await regRes.json();
    expect(regBody.user.role).toBe("SELLER");
    expect(regBody.redirectTo).toBe("/seller");
    const sellerCookie = extractCookieHeader(regRes);

    // Duplicate Seller email returns 409
    const dupRegRes = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Ani Duplikat",
          email: "ANI@warung.id",
          password: "password123",
        },
      }),
    );
    expect(dupRegRes.status).toBe(409);

    // Active buildings endpoint omits Inactive Buildings
    const buildingsRes = await getActiveBuildings();
    expect(buildingsRes.status).toBe(200);
    const buildingsBody = await buildingsRes.json();
    expect(buildingsBody.buildings).toHaveLength(2);
    expect(
      buildingsBody.buildings.some(
        (b: { id: string }) => b.id === inactiveBuilding.id,
      ),
    ).toBe(false);

    // Before setup, GET /api/seller/store returns null
    const beforeSetupRes = await getSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "GET",
        cookie: sellerCookie,
      }),
    );
    expect(beforeSetupRes.status).toBe(200);
    expect((await beforeSetupRes.json()).store).toBeNull();

    // Rejects creating Store on Inactive Building -> 400
    const badBuildingRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: sellerCookie,
        body: {
          buildingIds: [inactiveBuilding.id],
          latitude: -6.24,
          longitude: 106.83,
          name: "Warung Ani",
          whatsappNumber: "081255551111",
        },
      }),
    );
    expect(badBuildingRes.status).toBe(400);

    // Rejects creating Store when Seller coordinates are outside building radius -> 403
    const outOfRangeRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: sellerCookie,
        body: {
          buildingIds: [activeBuilding1.id],
          latitude: -6.23,
          longitude: 106.82,
          name: "Warung Ani",
          whatsappNumber: "081255551111",
        },
      }),
    );
    expect(outOfRangeRes.status).toBe(403);

    // Creates Store on Active Building: default deliveryFee=0, isActive=false, isOpen=true
    const createStoreRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: sellerCookie,
        body: {
          buildingIds: [activeBuilding1.id],
          latitude: -6.22,
          longitude: 106.81,
          name: "Warung Ani",
          description: "Nasi uduk dan kopi gedung",
          whatsappNumber: "0812-5555-1111",
        },
      }),
    );
    expect(createStoreRes.status).toBe(201);
    const createdStoreBody = await createStoreRes.json();
    expect(createdStoreBody.store.whatsappNumber).toBe("6281255551111");
    expect(createdStoreBody.store.deliveryFee).toBe(0);
    expect(createdStoreBody.store.isActive).toBe(false);
    expect(createdStoreBody.store.isOpen).toBe(true);
    expect(createdStoreBody.store.buildings.map((b: { id: string }) => b.id)).toEqual([
      activeBuilding1.id,
    ]);

    // 1 Seller = 1 Store invariant: second POST returns 409
    const secondStoreRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: sellerCookie,
        body: {
          buildingIds: [activeBuilding1.id],
          latitude: -6.22,
          longitude: 106.81,
          name: "Warung Ani 2",
          whatsappNumber: "081255551111",
        },
      }),
    );
    expect(secondStoreRes.status).toBe(409);
  });

  it("allows Seller to update profile, deliveryFee, and Open/Closed, blocks Building/isActive changes, and uploads via MediaStorage stub", async () => {
    const { activeBuilding1, activeBuilding2 } = await setupAdminAndBuildings();

    const regRes = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Budi Kopi",
          phone: "081344445555",
          password: "password123",
        },
      }),
    );
    const sellerCookie = extractCookieHeader(regRes);

    const createRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: sellerCookie,
        body: {
          buildingIds: [activeBuilding1.id],
          latitude: -6.22,
          longitude: 106.81,
          name: "Kopi Budi",
          whatsappNumber: "081344445555",
        },
      }),
    );
    expect(createRes.status).toBe(201);

    // Upload image via stub MediaStorage
    const stubStorage = createInMemoryMediaStorage();
    setMediaStorage(stubStorage);
    try {
      // Unauthenticated upload rejected (401)
      const unauthForm = new FormData();
      unauthForm.append(
        "file",
        new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47])], "logo.png", {
          type: "image/png",
        }),
      );
      const unauthUploadRes = await postUpload(
        new Request("http://localhost/api/uploads", {
          method: "POST",
          body: unauthForm,
        }),
      );
      expect(unauthUploadRes.status).toBe(401);

      // Invalid MIME rejected (400)
      const badForm = new FormData();
      badForm.append(
        "file",
        new File(["hello"], "note.txt", { type: "text/plain" }),
      );
      const badUploadRes = await postUpload(
        new Request("http://localhost/api/uploads", {
          method: "POST",
          headers: { cookie: sellerCookie },
          body: badForm,
        }),
      );
      expect(badUploadRes.status).toBe(400);

      // Valid PNG upload succeeds
      const okForm = new FormData();
      okForm.append(
        "file",
        new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47])], "logo.png", {
          type: "image/png",
        }),
      );
      const okUploadRes = await postUpload(
        new Request("http://localhost/api/uploads", {
          method: "POST",
          headers: { cookie: sellerCookie },
          body: okForm,
        }),
      );
      expect(okUploadRes.status).toBe(201);
      const uploadBody = await okUploadRes.json();
      expect(uploadBody.url).toMatch(/^https:\/\/stub\.blob\.local\//);
      expect(stubStorage.uploaded).toHaveLength(1);

      // Update Seller Store profile, deliveryFee, logoUrl, and isOpen
      const patchRes = await patchSellerStore(
        jsonRequest("http://localhost/api/seller/store", {
          method: "PATCH",
          cookie: sellerCookie,
          body: {
            name: "Kopi Budi Spesial",
            deliveryFee: 3000,
            logoUrl: uploadBody.url,
            isOpen: false,
          },
        }),
      );
      expect(patchRes.status).toBe(200);
      const patched = (await patchRes.json()).store;
      expect(patched.name).toBe("Kopi Budi Spesial");
      expect(patched.deliveryFee).toBe(3000);
      expect(patched.logoUrl).toBe(uploadBody.url);
      expect(patched.isOpen).toBe(false);
      expect(patched.isActive).toBe(false);

      // Seller cannot change Buildings or isActive -> 403
      const changeBuildingRes = await patchSellerStore(
        jsonRequest("http://localhost/api/seller/store", {
          method: "PATCH",
          cookie: sellerCookie,
          body: { buildingIds: [activeBuilding2.id] },
        }),
      );
      expect(changeBuildingRes.status).toBe(403);

      const selfActivateRes = await patchSellerStore(
        jsonRequest("http://localhost/api/seller/store", {
          method: "PATCH",
          cookie: sellerCookie,
          body: { isActive: true },
        }),
      );
      expect(selfActivateRes.status).toBe(403);
    } finally {
      setMediaStorage(null);
    }
  });

  it("supports admin Store moderation & Building reassignment, enforces RBAC, and cascades Seller deactivation to Store", async () => {
    const {
      superCookie,
      platformCookie,
      activeBuilding1,
      activeBuilding2,
      inactiveBuilding,
    } = await setupAdminAndBuildings();

    const regRes = await postRegisterSeller(
      jsonRequest("http://localhost/api/auth/register-seller", {
        method: "POST",
        body: {
          name: "Citra Snack",
          email: "citra@snack.id",
          password: "password123",
        },
      }),
    );
    const { user: sellerUser } = await regRes.json();
    const sellerCookie = extractCookieHeader(regRes);

    const storeRes = await postSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "POST",
        cookie: sellerCookie,
        body: {
          buildingIds: [activeBuilding1.id],
          latitude: -6.22,
          longitude: 106.81,
          name: "Snack Citra",
          whatsappNumber: "081200009999",
          deliveryFee: 1500,
        },
      }),
    );
    const { store } = await storeRes.json();

    // Unauthenticated & non-admin RBAC on /api/admin/stores
    expect(
      (
        await getAdminStores(
          jsonRequest("http://localhost/api/admin/stores", { method: "GET" }),
        )
      ).status,
    ).toBe(401);
    for (const nonAdminCookie of [sellerCookie]) {
      expect(
        (
          await getAdminStores(
            jsonRequest("http://localhost/api/admin/stores", {
              method: "GET",
              cookie: nonAdminCookie,
            }),
          )
        ).status,
      ).toBe(403);
      expect(
        (
          await patchAdminStore(
            jsonRequest(`http://localhost/api/admin/stores/${store.id}`, {
              method: "PATCH",
              cookie: nonAdminCookie,
              body: { isActive: true },
            }),
            { params: Promise.resolve({ id: store.id }) },
          )
        ).status,
      ).toBe(403);
    }

    // Non-Seller RBAC on /api/seller/store
    for (const nonSellerCookie of [platformCookie]) {
      expect(
        (
          await getSellerStore(
            jsonRequest("http://localhost/api/seller/store", {
              method: "GET",
              cookie: nonSellerCookie,
            }),
          )
        ).status,
      ).toBe(403);
    }

    // Platform Admin lists all Stores, activates Snack Citra, and assigns multiple Buildings
    const listRes = await getAdminStores(
      jsonRequest("http://localhost/api/admin/stores", {
        method: "GET",
        cookie: platformCookie,
      }),
    );
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.stores).toHaveLength(1);
    expect(
      listBody.stores[0].buildings.map((b: { id: string }) => b.id),
    ).toEqual([activeBuilding1.id]);
    expect(listBody.stores[0].seller.email).toBe("citra@snack.id");

    const activateMoveRes = await patchAdminStore(
      jsonRequest(`http://localhost/api/admin/stores/${store.id}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: {
          isActive: true,
          buildingIds: [activeBuilding1.id, activeBuilding2.id],
        },
      }),
      { params: Promise.resolve({ id: store.id }) },
    );
    expect(activateMoveRes.status).toBe(200);
    const moderatedStore = (await activateMoveRes.json()).store;
    expect(moderatedStore.isActive).toBe(true);
    expect(
      moderatedStore.buildings.map((b: { id: string }) => b.id).sort(),
    ).toEqual([activeBuilding1.id, activeBuilding2.id].sort());

    const filterBetaRes = await getAdminStores(
      jsonRequest(
        `http://localhost/api/admin/stores?buildingId=${activeBuilding2.id}`,
        { method: "GET", cookie: platformCookie },
      ),
    );
    expect(filterBetaRes.status).toBe(200);
    expect((await filterBetaRes.json()).stores).toHaveLength(1);

    // Assigning unknown or Inactive Building returns 400; unknown Store returns 404
    const missingUuid = "00000000-0000-4000-8000-000000000000";
    expect(
      (
        await patchAdminStore(
          jsonRequest(`http://localhost/api/admin/stores/${store.id}`, {
            method: "PATCH",
            cookie: superCookie,
            body: { buildingIds: [missingUuid] },
          }),
          { params: Promise.resolve({ id: store.id }) },
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await patchAdminStore(
          jsonRequest(`http://localhost/api/admin/stores/${store.id}`, {
            method: "PATCH",
            cookie: platformCookie,
            body: { buildingIds: [inactiveBuilding.id] },
          }),
          { params: Promise.resolve({ id: store.id }) },
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await patchAdminStore(
          jsonRequest(`http://localhost/api/admin/stores/${missingUuid}`, {
            method: "PATCH",
            cookie: superCookie,
            body: { isActive: false },
          }),
          { params: Promise.resolve({ id: missingUuid }) },
        )
      ).status,
    ).toBe(404);

    // Super Admin deactivates Seller -> Store becomes Inactive AND Seller session immediately revoked
    const deactivateSellerRes = await patchAdminUserById(
      jsonRequest(`http://localhost/api/admin/users/${sellerUser.id}`, {
        method: "PATCH",
        cookie: superCookie,
        body: { isActive: false },
      }),
      { params: Promise.resolve({ id: sellerUser.id }) },
    );
    expect(deactivateSellerRes.status).toBe(200);

    // Platform Admin cannot re-activate a Store while its Seller is deactivated (400)
    expect(
      (
        await patchAdminStore(
          jsonRequest(`http://localhost/api/admin/stores/${store.id}`, {
            method: "PATCH",
            cookie: platformCookie,
            body: { isActive: true },
          }),
          { params: Promise.resolve({ id: store.id }) },
        )
      ).status,
    ).toBe(400);

    // Seller session immediately invalid
    expect(
      (
        await getMe(
          jsonRequest("http://localhost/api/auth/me", {
            method: "GET",
            cookie: sellerCookie,
          }),
        )
      ).status,
    ).toBe(401);

    // Store is now Inactive in Admin Stores list
    const afterCascadeRes = await getAdminStores(
      jsonRequest("http://localhost/api/admin/stores", {
        method: "GET",
        cookie: platformCookie,
      }),
    );
    expect(afterCascadeRes.status).toBe(200);
    expect((await afterCascadeRes.json()).stores[0].isActive).toBe(false);

    // Super Admin reactivates Seller -> Seller can log in again, Store stays Inactive until moderated
    const reactivateSellerRes = await patchAdminUserById(
      jsonRequest(`http://localhost/api/admin/users/${sellerUser.id}`, {
        method: "PATCH",
        cookie: superCookie,
        body: { isActive: true },
      }),
      { params: Promise.resolve({ id: sellerUser.id }) },
    );
    expect(reactivateSellerRes.status).toBe(200);
    expect((await reactivateSellerRes.json()).user.isActive).toBe(true);

    const reactivatedSellerCookie = await loginAs(
      "citra@snack.id",
      "password123",
    );
    const storeAfterSellerReactivateRes = await getSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "GET",
        cookie: reactivatedSellerCookie,
      }),
    );
    expect(storeAfterSellerReactivateRes.status).toBe(200);
    expect((await storeAfterSellerReactivateRes.json()).store.isActive).toBe(
      false,
    );

    // Platform Admin can now re-activate the Store
    const reactivateStoreRes = await patchAdminStore(
      jsonRequest(`http://localhost/api/admin/stores/${store.id}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { isActive: true },
      }),
      { params: Promise.resolve({ id: store.id }) },
    );
    expect(reactivateStoreRes.status).toBe(200);
    expect((await reactivateStoreRes.json()).store.isActive).toBe(true);

    const storeAfterStoreReactivateRes = await getSellerStore(
      jsonRequest("http://localhost/api/seller/store", {
        method: "GET",
        cookie: reactivatedSellerCookie,
      }),
    );
    expect(storeAfterStoreReactivateRes.status).toBe(200);
    expect((await storeAfterStoreReactivateRes.json()).store.isActive).toBe(
      true,
    );
  });
});
