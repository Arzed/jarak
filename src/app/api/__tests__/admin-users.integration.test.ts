import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getAdminUsers, POST as postAdminUser } from "@/app/api/admin/users/route";
import { PATCH as patchAdminUser } from "@/app/api/admin/users/[id]/route";
import { GET as getMe } from "@/app/api/auth/me/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { seedSuperAdmin } from "@/db/seed-super-admin";
import { USER_ROLES } from "@/lib/auth/roles";
import { createTestDb, extractCookieHeader, jsonRequest } from "@/test/db";
import type { AppDb } from "@/db";

describe("Super Admin Users API integration", () => {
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

  it("allows Super Admin to create, list, filter, and update users including Platform Admin", async () => {
    await seedSuperAdmin(db, {
      email: "super@jarak.id",
      phone: "628110000001",
      password: "super-password",
    });
    const superCookie = await loginAs("super@jarak.id", "super-password");

    // Create Platform Admin
    const createRes = await postAdminUser(
      jsonRequest("http://localhost/api/admin/users", {
        method: "POST",
        cookie: superCookie,
        body: {
          name: "Budi Platform",
          email: "budi@jarak.id",
          phone: "081234567890",
          password: "password123",
          role: "PLATFORM_ADMIN",
        },
      }),
    );
    expect(createRes.status).toBe(201);
    const createdBody = await createRes.json();
    expect(createdBody.user.role).toBe("PLATFORM_ADMIN");
    expect(createdBody.user.phone).toBe("6281234567890");
    expect(createdBody.user.passwordHash).toBeUndefined();

    // Duplicate email returns 409
    const dupRes = await postAdminUser(
      jsonRequest("http://localhost/api/admin/users", {
        method: "POST",
        cookie: superCookie,
        body: {
          name: "Budi Clone",
          email: "BUDI@jarak.id",
          password: "password123",
          role: "SELLER",
        },
      }),
    );
    expect(dupRes.status).toBe(409);

    // Filter by role & search query
    const filteredRes = await getAdminUsers(
      jsonRequest(
        "http://localhost/api/admin/users?role=PLATFORM_ADMIN&q=budi",
        {
          method: "GET",
          cookie: superCookie,
        },
      ),
    );
    expect(filteredRes.status).toBe(200);
    const filteredBody = await filteredRes.json();
    expect(filteredBody.users).toHaveLength(1);
    expect(filteredBody.users[0].id).toBe(createdBody.user.id);

    // Update user name and role
    const patchRes = await patchAdminUser(
      jsonRequest(
        `http://localhost/api/admin/users/${createdBody.user.id}`,
        {
          method: "PATCH",
          cookie: superCookie,
          body: {
            name: "Budi Updated",
            role: "SELLER",
          },
        },
      ),
      { params: Promise.resolve({ id: createdBody.user.id }) },
    );
    expect(patchRes.status).toBe(200);
    const patchedBody = await patchRes.json();
    expect(patchedBody.user.name).toBe("Budi Updated");
    expect(patchedBody.user.role).toBe("SELLER");
  });

  it("rejects unauthenticated (401) and non-Super Admin roles (403)", async () => {
    const superAdmin = await seedSuperAdmin(db, {
      email: "super@jarak.id",
      phone: "628110000001",
      password: "super-password",
    });
    const superCookie = await loginAs("super@jarak.id", "super-password");

    // Unauthenticated callers get 401
    expect(
      (
        await getAdminUsers(
          jsonRequest("http://localhost/api/admin/users", { method: "GET" }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await postAdminUser(
          jsonRequest("http://localhost/api/admin/users", {
            method: "POST",
            body: {
              name: "Anon",
              email: "anon@jarak.id",
              password: "password123",
              role: "SELLER",
            },
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await patchAdminUser(
          jsonRequest(`http://localhost/api/admin/users/${superAdmin.id}`, {
            method: "PATCH",
            body: { name: "Anon" },
          }),
          { params: Promise.resolve({ id: superAdmin.id }) },
        )
      ).status,
    ).toBe(401);

    // Non-Super Admin roles get 403
    for (const role of USER_ROLES.filter((r) => r !== "SUPER_ADMIN")) {
      const email = `${role.toLowerCase()}@jarak.id`;
      const created = await postAdminUser(
        jsonRequest("http://localhost/api/admin/users", {
          method: "POST",
          cookie: superCookie,
          body: {
            name: `User ${role}`,
            email,
            password: "password123",
            role,
          },
        }),
      );
      expect(created.status).toBe(201);
      const createdBody = await created.json();

      const cookie = await loginAs(email, "password123");

      expect(
        (
          await getAdminUsers(
            jsonRequest("http://localhost/api/admin/users", {
              method: "GET",
              cookie,
            }),
          )
        ).status,
      ).toBe(403);

      expect(
        (
          await postAdminUser(
            jsonRequest("http://localhost/api/admin/users", {
              method: "POST",
              cookie,
              body: {
                name: "Blocked",
                email: `blocked-${role.toLowerCase()}@jarak.id`,
                password: "password123",
                role: "SELLER",
              },
            }),
          )
        ).status,
      ).toBe(403);

      expect(
        (
          await patchAdminUser(
            jsonRequest(
              `http://localhost/api/admin/users/${createdBody.user.id}`,
              {
                method: "PATCH",
                cookie,
                body: { name: "Hacked" },
              },
            ),
            { params: Promise.resolve({ id: createdBody.user.id }) },
          )
        ).status,
      ).toBe(403);
    }
  });

  it("immediately revokes active sessions upon deactivation and blocks self-deactivation/demotion", async () => {
    const superAdmin = await seedSuperAdmin(db, {
      email: "super@jarak.id",
      phone: "628110000001",
      password: "super-password",
    });
    const superCookie = await loginAs("super@jarak.id", "super-password");

    // Self-deactivation and self-demotion rejected
    const selfDeactivateRes = await patchAdminUser(
      jsonRequest(`http://localhost/api/admin/users/${superAdmin.id}`, {
        method: "PATCH",
        cookie: superCookie,
        body: { isActive: false },
      }),
      { params: Promise.resolve({ id: superAdmin.id }) },
    );
    expect(selfDeactivateRes.status).toBe(400);

    const selfDemoteRes = await patchAdminUser(
      jsonRequest(`http://localhost/api/admin/users/${superAdmin.id}`, {
        method: "PATCH",
        cookie: superCookie,
        body: { role: "PLATFORM_ADMIN" },
      }),
      { params: Promise.resolve({ id: superAdmin.id }) },
    );
    expect(selfDemoteRes.status).toBe(400);

    // Create and sign in Platform Admin
    const createRes = await postAdminUser(
      jsonRequest("http://localhost/api/admin/users", {
        method: "POST",
        cookie: superCookie,
        body: {
          name: "Ops Admin",
          email: "ops@jarak.id",
          password: "password123",
          role: "PLATFORM_ADMIN",
        },
      }),
    );
    expect(createRes.status).toBe(201);
    const { user: opsUser } = await createRes.json();

    const opsCookie = await loginAs("ops@jarak.id", "password123");
    const meBefore = await getMe(
      jsonRequest("http://localhost/api/auth/me", {
        method: "GET",
        cookie: opsCookie,
      }),
    );
    expect(meBefore.status).toBe(200);

    // Deactivate Ops Admin
    const deactivateRes = await patchAdminUser(
      jsonRequest(`http://localhost/api/admin/users/${opsUser.id}`, {
        method: "PATCH",
        cookie: superCookie,
        body: { isActive: false },
      }),
      { params: Promise.resolve({ id: opsUser.id }) },
    );
    expect(deactivateRes.status).toBe(200);
    expect((await deactivateRes.json()).user.isActive).toBe(false);

    // Existing session cookie immediately invalid
    const meAfter = await getMe(
      jsonRequest("http://localhost/api/auth/me", {
        method: "GET",
        cookie: opsCookie,
      }),
    );
    expect(meAfter.status).toBe(401);

    // Re-login blocked
    const reloginRes = await postLogin(
      jsonRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { identifier: "ops@jarak.id", password: "password123" },
      }),
    );
    expect(reloginRes.status).toBe(403);
  });
});
