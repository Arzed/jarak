import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  GET as getAdminBuildings,
  POST as postAdminBuilding,
} from "@/app/api/admin/buildings/route";
import { PATCH as patchAdminBuilding } from "@/app/api/admin/buildings/[id]/route";
import { GET as getBuildingQr } from "@/app/api/admin/buildings/[id]/qr/route";
import { GET as getMe } from "@/app/api/auth/me/route";
import { POST as postAdminUser } from "@/app/api/admin/users/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { seedSuperAdmin } from "@/db/seed-super-admin";
import { buildBuildingPublicUrl, generateBuildingQrSvg } from "@/lib/qr";
import { createTestDb, extractCookieHeader, jsonRequest } from "@/test/db";
import type { AppDb } from "@/db";

describe("Admin Buildings & QR API integration", () => {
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

  async function setupActors() {
    await seedSuperAdmin(db, {
      email: "super@jarak.id",
      phone: "628110000001",
      password: "super-password",
    });
    const superCookie = await loginAs("super@jarak.id", "super-password");

    const createPlatformRes = await postAdminUser(
      jsonRequest("http://localhost/api/admin/users", {
        method: "POST",
        cookie: superCookie,
        body: {
          name: "Platform Ops",
          email: "platform@jarak.id",
          password: "password123",
          role: "PLATFORM_ADMIN",
        },
      }),
    );
    expect(createPlatformRes.status).toBe(201);

    const platformCookie = await loginAs("platform@jarak.id", "password123");
    expect(
      (
        await getMe(
          jsonRequest("http://localhost/api/auth/me", {
            method: "GET",
            cookie: platformCookie,
          }),
        )
      ).status,
    ).toBe(200);

    return { superCookie, platformCookie };
  }

  it("allows Platform Admin and Super Admin to create (default radius 200 m & auto slug), list, filter, and update Buildings", async () => {
    const { superCookie, platformCookie } = await setupActors();

    // Platform Admin creates Building omitting radiusMeters and slug -> defaults to 200 m & auto slug
    const createDefaultRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Menara Sudirman Tower A",
          address: "Jl. Jend. Sudirman Kav. 52, Jakarta Selatan",
          latitude: -6.2245,
          longitude: 106.8098,
        },
      }),
    );
    expect(createDefaultRes.status).toBe(201);
    const defaultBody = await createDefaultRes.json();
    expect(defaultBody.building.slug).toBe("menara-sudirman-tower-a");
    expect(defaultBody.building.radiusMeters).toBe(200);
    expect(defaultBody.building.isActive).toBe(true);

    // Super Admin creates Building with custom slug and custom radius
    const createCustomRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: superCookie,
        body: {
          name: "Apartemen Kemang Village",
          slug: "Kemang Village!!",
          address: "Jl. Pangeran Antasari No. 36, Jakarta Selatan",
          latitude: -6.2612,
          longitude: 106.8111,
          radiusMeters: 350,
          isActive: false,
        },
      }),
    );
    expect(createCustomRes.status).toBe(201);
    const customBody = await createCustomRes.json();
    expect(customBody.building.slug).toBe("kemang-village");
    expect(customBody.building.radiusMeters).toBe(350);
    expect(customBody.building.isActive).toBe(false);

    // Filter by status & search query
    const activeSearchRes = await getAdminBuildings(
      jsonRequest(
        "http://localhost/api/admin/buildings?status=active&q=sudirman",
        {
          method: "GET",
          cookie: platformCookie,
        },
      ),
    );
    expect(activeSearchRes.status).toBe(200);
    const activeSearchBody = await activeSearchRes.json();
    expect(activeSearchBody.buildings).toHaveLength(1);
    expect(activeSearchBody.buildings[0].id).toBe(defaultBody.building.id);

    // Update coordinates, radius, and status
    const patchRes = await patchAdminBuilding(
      jsonRequest(
        `http://localhost/api/admin/buildings/${customBody.building.id}`,
        {
          method: "PATCH",
          cookie: platformCookie,
          body: {
            name: "Apartemen Kemang Residence",
            radiusMeters: 275,
            isActive: true,
          },
        },
      ),
      { params: Promise.resolve({ id: customBody.building.id }) },
    );
    expect(patchRes.status).toBe(200);
    const patchedBody = await patchRes.json();
    expect(patchedBody.building.name).toBe("Apartemen Kemang Residence");
    expect(patchedBody.building.radiusMeters).toBe(275);
    expect(patchedBody.building.isActive).toBe(true);
  });

  it("enforces slug uniqueness and validates coordinates, radius, UUIDs, and 404s", async () => {
    const { platformCookie } = await setupActors();

    const firstRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Tower Satu",
          slug: "tower-satu",
          address: "Jl. Gatot Subroto No. 1",
          latitude: -6.21,
          longitude: 106.82,
        },
      }),
    );
    expect(firstRes.status).toBe(201);
    const { building: first } = await firstRes.json();

    const secondRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Tower Dua",
          slug: "tower-dua",
          address: "Jl. Gatot Subroto No. 2",
          latitude: -6.22,
          longitude: 106.83,
        },
      }),
    );
    expect(secondRes.status).toBe(201);
    const { building: second } = await secondRes.json();

    // Duplicate slug on POST -> 409
    const dupPostRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Tower Satu Duplikat",
          slug: "tower-satu",
          address: "Jl. Gatot Subroto No. 3",
          latitude: -6.23,
          longitude: 106.84,
        },
      }),
    );
    expect(dupPostRes.status).toBe(409);

    // Duplicate slug on PATCH -> 409
    const dupPatchRes = await patchAdminBuilding(
      jsonRequest(`http://localhost/api/admin/buildings/${second.id}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { slug: "tower-satu" },
      }),
      { params: Promise.resolve({ id: second.id }) },
    );
    expect(dupPatchRes.status).toBe(409);

    // Any positive integer radius (e.g. 5 m) is accepted
    const smallRadiusRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Kiosk Lobby",
          address: "Jl. Gatot Subroto No. 5",
          latitude: -6.24,
          longitude: 106.85,
          radiusMeters: 5,
        },
      }),
    );
    expect(smallRadiusRes.status).toBe(201);
    expect((await smallRadiusRes.json()).building.radiusMeters).toBe(5);

    // Invalid coordinates & non-positive radius -> 400
    const invalidPayloads = [
      {
        name: "Bad Lat High",
        address: "Jl. Contoh No. 1",
        latitude: 95,
        longitude: 106.8,
      },
      {
        name: "Bad Lat Low",
        address: "Jl. Contoh No. 1",
        latitude: -95,
        longitude: 106.8,
      },
      {
        name: "Bad Lng",
        address: "Jl. Contoh No. 1",
        latitude: -6.2,
        longitude: 190,
      },
      {
        name: "Bad Radius Zero",
        address: "Jl. Contoh No. 1",
        latitude: -6.2,
        longitude: 106.8,
        radiusMeters: 0,
      },
      {
        name: "Bad Radius Negative",
        address: "Jl. Contoh No. 1",
        latitude: -6.2,
        longitude: 106.8,
        radiusMeters: -10,
      },
    ];
    for (const payload of invalidPayloads) {
      const badRes = await postAdminBuilding(
        jsonRequest("http://localhost/api/admin/buildings", {
          method: "POST",
          cookie: platformCookie,
          body: payload,
        }),
      );
      expect(badRes.status).toBe(400);
    }

    // Invalid UUID -> 400
    const badUuidRes = await patchAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings/not-a-uuid", {
        method: "PATCH",
        cookie: platformCookie,
        body: { name: "X" },
      }),
      { params: Promise.resolve({ id: "not-a-uuid" }) },
    );
    expect(badUuidRes.status).toBe(400);

    // Non-existent UUID -> 404
    const missingUuid = "00000000-0000-4000-8000-000000000000";
    const missingRes = await patchAdminBuilding(
      jsonRequest(`http://localhost/api/admin/buildings/${missingUuid}`, {
        method: "PATCH",
        cookie: platformCookie,
        body: { name: "Updated" },
      }),
      { params: Promise.resolve({ id: missingUuid }) },
    );
    expect(missingRes.status).toBe(404);
    expect(first.id).toBeTruthy();
  });

  it("enforces RBAC and serves downloadable SVG/PNG QR codes pointing to /b/{slug}", async () => {
    const { superCookie, platformCookie } = await setupActors();

    const createRes = await postAdminBuilding(
      jsonRequest("http://localhost/api/admin/buildings", {
        method: "POST",
        cookie: platformCookie,
        body: {
          name: "Menara QR",
          slug: "menara-qr",
          address: "Jl. HR Rasuna Said Kav. 10",
          latitude: -6.22,
          longitude: 106.83,
        },
      }),
    );
    expect(createRes.status).toBe(201);
    const { building } = await createRes.json();

    // Unauthenticated -> 401
    expect(
      (
        await getAdminBuildings(
          jsonRequest("http://localhost/api/admin/buildings", { method: "GET" }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await getBuildingQr(
          jsonRequest(
            `http://localhost/api/admin/buildings/${building.id}/qr?format=svg`,
            { method: "GET" },
          ),
          { params: Promise.resolve({ id: building.id }) },
        )
      ).status,
    ).toBe(401);

    // SELLER and COURIER -> 403
    for (const role of ["SELLER", "COURIER"] as const) {
      const email = `${role.toLowerCase()}-b@jarak.id`;
      await postAdminUser(
        jsonRequest("http://localhost/api/admin/users", {
          method: "POST",
          cookie: superCookie,
          body: {
            name: `Role ${role}`,
            email,
            password: "password123",
            role,
          },
        }),
      );
      const roleCookie = await loginAs(email, "password123");

      expect(
        (
          await getAdminBuildings(
            jsonRequest("http://localhost/api/admin/buildings", {
              method: "GET",
              cookie: roleCookie,
            }),
          )
        ).status,
      ).toBe(403);
      expect(
        (
          await postAdminBuilding(
            jsonRequest("http://localhost/api/admin/buildings", {
              method: "POST",
              cookie: roleCookie,
              body: {
                name: "Blocked",
                address: "Jl. Blocked No. 1",
                latitude: -6.2,
                longitude: 106.8,
              },
            }),
          )
        ).status,
      ).toBe(403);
      expect(
        (
          await patchAdminBuilding(
            jsonRequest(`http://localhost/api/admin/buildings/${building.id}`, {
              method: "PATCH",
              cookie: roleCookie,
              body: { name: "Blocked" },
            }),
            { params: Promise.resolve({ id: building.id }) },
          )
        ).status,
      ).toBe(403);
      expect(
        (
          await getBuildingQr(
            jsonRequest(
              `http://localhost/api/admin/buildings/${building.id}/qr?format=png`,
              { method: "GET", cookie: roleCookie },
            ),
            { params: Promise.resolve({ id: building.id }) },
          )
        ).status,
      ).toBe(403);
    }

    // SVG download
    const svgRes = await getBuildingQr(
      jsonRequest(
        `http://localhost/api/admin/buildings/${building.id}/qr?format=svg`,
        { method: "GET", cookie: platformCookie },
      ),
      { params: Promise.resolve({ id: building.id }) },
    );
    expect(svgRes.status).toBe(200);
    expect(svgRes.headers.get("content-type")).toContain("image/svg+xml");
    expect(svgRes.headers.get("content-disposition")).toBe(
      'attachment; filename="jarak-qr-menara-qr.svg"',
    );
    const svgText = await svgRes.text();
    const expectedQrUrl = buildBuildingPublicUrl("menara-qr", "http://localhost");
    expect(expectedQrUrl).toBe("http://localhost/b/menara-qr");
    expect(svgText).toBe(await generateBuildingQrSvg(expectedQrUrl));

    // Inline SVG preview
    const inlineSvgRes = await getBuildingQr(
      jsonRequest(
        `http://localhost/api/admin/buildings/${building.id}/qr?format=svg&disposition=inline`,
        { method: "GET", cookie: superCookie },
      ),
      { params: Promise.resolve({ id: building.id }) },
    );
    expect(inlineSvgRes.status).toBe(200);
    expect(inlineSvgRes.headers.get("content-disposition")).toBe("inline");

    // PNG download (and default)
    const pngRes = await getBuildingQr(
      jsonRequest(
        `http://localhost/api/admin/buildings/${building.id}/qr?format=png`,
        { method: "GET", cookie: superCookie },
      ),
      { params: Promise.resolve({ id: building.id }) },
    );
    expect(pngRes.status).toBe(200);
    expect(pngRes.headers.get("content-type")).toContain("image/png");
    expect(pngRes.headers.get("content-disposition")).toBe(
      'attachment; filename="jarak-qr-menara-qr.png"',
    );
    const pngBytes = new Uint8Array(await pngRes.arrayBuffer());
    expect(Array.from(pngBytes.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);

    // Invalid format -> 400; unknown UUID -> 404
    const badFormatRes = await getBuildingQr(
      jsonRequest(
        `http://localhost/api/admin/buildings/${building.id}/qr?format=pdf`,
        { method: "GET", cookie: platformCookie },
      ),
      { params: Promise.resolve({ id: building.id }) },
    );
    expect(badFormatRes.status).toBe(400);

    const missingUuid = "00000000-0000-4000-8000-000000000000";
    const notFoundRes = await getBuildingQr(
      jsonRequest(
        `http://localhost/api/admin/buildings/${missingUuid}/qr?format=png`,
        { method: "GET", cookie: platformCookie },
      ),
      { params: Promise.resolve({ id: missingUuid }) },
    );
    expect(notFoundRes.status).toBe(404);
  });
});
