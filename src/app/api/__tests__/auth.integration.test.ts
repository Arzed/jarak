import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getMe } from "@/app/api/auth/me/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { POST as postLogout } from "@/app/api/auth/logout/route";
import { seedSuperAdmin } from "@/db/seed-super-admin";
import { hashPassword } from "@/lib/auth/password";
import { users } from "@/db/schema";
import { createTestDb, extractCookieHeader, jsonRequest } from "@/test/db";
import type { AppDb } from "@/db";

describe("Auth API integration", () => {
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

  it("seeds Super Admin idempotently and supports login via email and phone, /me, and logout", async () => {
    const firstSeed = await seedSuperAdmin(db, {
      name: "Root Jarak",
      email: "Admin@Jarak.id",
      phone: "08110000001",
      password: "secret-password",
    });
    const secondSeed = await seedSuperAdmin(db, {
      email: "admin@jarak.id",
      phone: "628110000001",
      password: "secret-password",
    });
    expect(secondSeed.id).toBe(firstSeed.id);

    // Login via email (case-insensitive)
    const emailRes = await postLogin(
      jsonRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { identifier: "ADMIN@JARAK.ID", password: "secret-password" },
      }),
    );
    expect(emailRes.status).toBe(200);
    const emailBody = await emailRes.json();
    expect(emailBody.redirectTo).toBe("/admin/users");
    expect(emailBody.user.email).toBe("admin@jarak.id");
    expect(emailBody.user.passwordHash).toBeUndefined();

    const cookie = extractCookieHeader(emailRes);

    // /api/auth/me returns active user
    const meRes = await getMe(
      jsonRequest("http://localhost/api/auth/me", {
        method: "GET",
        cookie,
      }),
    );
    expect(meRes.status).toBe(200);
    const meBody = await meRes.json();
    expect(meBody.user.id).toBe(firstSeed.id);

    // Logout revokes session
    const logoutRes = await postLogout(
      jsonRequest("http://localhost/api/auth/logout", {
        method: "POST",
        cookie,
      }),
    );
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await getMe(
      jsonRequest("http://localhost/api/auth/me", {
        method: "GET",
        cookie,
      }),
    );
    expect(meAfterLogout.status).toBe(401);

    // Login via Indonesian phone format (0811... matches 62811...)
    const phoneRes = await postLogin(
      jsonRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { identifier: "0811-0000-001", password: "secret-password" },
      }),
    );
    expect(phoneRes.status).toBe(200);
  });

  it("rejects wrong password with 401 and inactive account with 403", async () => {
    await seedSuperAdmin(db, {
      email: "admin@jarak.id",
      phone: "628110000001",
      password: "secret-password",
    });

    const wrongPassRes = await postLogin(
      jsonRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { identifier: "admin@jarak.id", password: "wrong-password" },
      }),
    );
    expect(wrongPassRes.status).toBe(401);

    await db.insert(users).values({
      name: "Nonaktif User",
      email: "off@jarak.id",
      passwordHash: await hashPassword("secret-password"),
      role: "PLATFORM_ADMIN",
      isActive: false,
    });

    const inactiveRes = await postLogin(
      jsonRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { identifier: "off@jarak.id", password: "secret-password" },
      }),
    );
    expect(inactiveRes.status).toBe(403);
  });

  it("returns role-specific dashboard redirects for all registered roles", async () => {
    const passwordHash = await hashPassword("secret-password");
    await db.insert(users).values([
      {
        name: "Super User",
        email: "super-r@jarak.id",
        passwordHash,
        role: "SUPER_ADMIN",
        isActive: true,
      },
      {
        name: "Platform User",
        email: "platform-r@jarak.id",
        passwordHash,
        role: "PLATFORM_ADMIN",
        isActive: true,
      },
      {
        name: "Seller User",
        email: "seller-r@jarak.id",
        passwordHash,
        role: "SELLER",
        isActive: true,
      },
      {
        name: "Courier User",
        email: "courier-r@jarak.id",
        passwordHash,
        role: "COURIER",
        isActive: true,
      },
    ]);

    const cases = [
      ["super-r@jarak.id", "/admin/users"],
      ["platform-r@jarak.id", "/admin/buildings"],
      ["seller-r@jarak.id", "/seller"],
      ["courier-r@jarak.id", "/courier"],
    ] as const;

    for (const [identifier, expectedRedirect] of cases) {
      const res = await postLogin(
        jsonRequest("http://localhost/api/auth/login", {
          method: "POST",
          body: { identifier, password: "secret-password" },
        }),
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.redirectTo).toBe(expectedRedirect);
    }
  });
});
