import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppDb } from "@/db";
import {
  buildings,
  sessions,
  stores,
  users,
} from "@/db/schema";

const mockState = vi.hoisted(() => ({
  getDb: vi.fn(),
  requireSuperAdmin: vi.fn(),
  requirePlatformOrSuperAdmin: vi.fn(),
  requireSeller: vi.fn(),
  hashPassword: vi.fn(),
  verifyPassword: vi.fn(),
  createSession: vi.fn(),
  revokeAllUserSessions: vi.fn(),
  findSellerStoreWithBuilding: vi.fn(),
  getStoreWithDetailsById: vi.fn(),
}));

vi.mock("@/db", () => ({
  getDb: mockState.getDb,
}));

vi.mock("@/lib/auth/guards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/guards")>();
  return {
    ...actual,
    requireSuperAdmin: mockState.requireSuperAdmin,
    requirePlatformOrSuperAdmin: mockState.requirePlatformOrSuperAdmin,
    requireSeller: mockState.requireSeller,
  };
});

vi.mock("@/lib/auth/password", () => ({
  hashPassword: mockState.hashPassword,
  verifyPassword: mockState.verifyPassword,
}));

vi.mock("@/lib/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/session")>();
  return {
    ...actual,
    createSession: mockState.createSession,
    revokeAllUserSessions: mockState.revokeAllUserSessions,
  };
});

vi.mock("@/lib/stores/queries", () => ({
  findSellerStoreWithBuilding: mockState.findSellerStoreWithBuilding,
  getStoreWithDetailsById: mockState.getStoreWithDetailsById,
}));

import { PATCH as patchAdminStore } from "@/app/api/admin/stores/[id]/route";
import { PATCH as patchAdminUser } from "@/app/api/admin/users/[id]/route";
import { POST as postLogin } from "@/app/api/auth/login/route";
import { POST as postRegisterSeller } from "@/app/api/auth/register-seller/route";
import {
  PATCH as patchSellerStore,
  POST as postSellerStore,
} from "@/app/api/seller/store/route";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import {
  adminUpdateStoreSchema,
  updateSellerStoreSchema,
} from "@/lib/validators/stores";
import { updateUserSchema } from "@/lib/validators/users";

const SUPER_ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const SELLER_ID = "22222222-2222-4222-8222-222222222222";
const STORE_ID = "33333333-3333-4333-8333-333333333333";
const BUILDING_ID = "44444444-4444-4444-8444-444444444444";
const COURIER_1_ID = "55555555-5555-4555-8555-555555555555";
const COURIER_2_ID = "66666666-6666-4666-8666-666666666666";

function makeJsonReq(url: string, method: string, body?: unknown): Request {
  return new Request(url, {
    method,
    headers:
      body !== undefined ? { "content-type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function makeSellerUser(overrides: Partial<{
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: "SELLER" | "SUPER_ADMIN" | "PLATFORM_ADMIN" | "COURIER";
  isActive: boolean;
}> = {}) {
  const now = new Date("2026-12-06T00:00:00.000Z");
  return {
    id: overrides.id ?? SELLER_ID,
    name: overrides.name ?? "Ani Seller",
    email: overrides.email === undefined ? "ani@warung.id" : overrides.email,
    phone: overrides.phone === undefined ? "6281255551111" : overrides.phone,
    role: overrides.role ?? ("SELLER" as const),
    isActive: overrides.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  };
}

function makeStoreWithDetails(overrides: {
  storeIsActive?: boolean;
  sellerIsActive?: boolean;
} = {}) {
  const now = new Date("2026-12-06T00:00:00.000Z");
  return {
    id: STORE_ID,
    sellerId: SELLER_ID,
    buildingId: BUILDING_ID,
    name: "Warung Ani",
    description: null,
    whatsappNumber: "6281255551111",
    logoUrl: null,
    deliveryFee: 0,
    isActive: overrides.storeIsActive ?? false,
    isOpen: true,
    createdAt: now,
    updatedAt: now,
    building: {
      id: BUILDING_ID,
      name: "Tower Alpha",
      slug: "tower-alpha",
      address: "Jl. Sudirman No. 1",
      isActive: true,
    },
    seller: makeSellerUser({
      isActive: overrides.sellerIsActive ?? true,
    }),
  };
}

interface UpdateCallRecord {
  table: unknown;
  values: Record<string, unknown>;
}

function createSelectChain(results: unknown[][]) {
  let idx = 0;
  return vi.fn(() => {
    const rows = results[idx++] ?? [];
    const limit = vi.fn().mockResolvedValue(rows);
    const where = vi.fn(() => {
      const thenable = Promise.resolve(rows) as Promise<unknown[]> & {
        limit: typeof limit;
      };
      thenable.limit = limit;
      return thenable;
    });
    const from = vi.fn(() => ({ where }));
    return { from };
  });
}

function createUpdateChain(
  returningQueue: unknown[][],
  recordedCalls: UpdateCallRecord[],
) {
  let retIdx = 0;
  return vi.fn((table: unknown) => ({
    set: vi.fn((values: Record<string, unknown>) => {
      recordedCalls.push({ table, values });
      return {
        where: vi.fn(() => {
          const rows = returningQueue[retIdx++] ?? [];
          const result = Promise.resolve(rows) as Promise<unknown[]> & {
            returning: () => Promise<unknown[]>;
          };
          result.returning = vi.fn().mockResolvedValue(rows);
          return result;
        }),
      };
    }),
  }));
}

function createDeleteChain(recordedTables: unknown[]) {
  return vi.fn((table: unknown) => {
    recordedTables.push(table);
    return {
      where: vi.fn().mockResolvedValue([]),
    };
  });
}

function createInsertChain(
  returningRows: unknown[],
  recordedInserts: Array<{ table: unknown; values: Record<string, unknown> }>,
) {
  return vi.fn((table: unknown) => ({
    values: vi.fn((values: Record<string, unknown>) => {
      recordedInserts.push({ table, values });
      return {
        returning: vi.fn().mockResolvedValue(returningRows),
      };
    }),
  }));
}

describe("Seller & Store aktif/nonaktif unit tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Validator schemas (aktif/nonaktif Seller & Store)", () => {
    it("updateUserSchema accepts boolean isActive and rejects non-boolean values", () => {
      expect(updateUserSchema.parse({ isActive: true })).toEqual({
        isActive: true,
      });
      expect(updateUserSchema.parse({ isActive: false })).toEqual({
        isActive: false,
      });

      expect(updateUserSchema.safeParse({ isActive: "true" }).success).toBe(
        false,
      );
      expect(updateUserSchema.safeParse({ isActive: 1 }).success).toBe(false);
      expect(updateUserSchema.safeParse({ isActive: null }).success).toBe(
        false,
      );
    });

    it("adminUpdateStoreSchema accepts boolean isActive and rejects empty or invalid payloads", () => {
      expect(adminUpdateStoreSchema.parse({ isActive: true })).toEqual({
        isActive: true,
      });
      expect(adminUpdateStoreSchema.parse({ isActive: false })).toEqual({
        isActive: false,
      });

      const emptyRes = adminUpdateStoreSchema.safeParse({});
      expect(emptyRes.success).toBe(false);
      if (!emptyRes.success) {
        expect(emptyRes.error.issues[0]?.message).toBe(
          "Sertakan minimal isActive atau buildingId",
        );
      }

      expect(
        adminUpdateStoreSchema.safeParse({ isActive: "false" }).success,
      ).toBe(false);
      expect(adminUpdateStoreSchema.safeParse({ isActive: null }).success).toBe(
        false,
      );
    });

    it("updateSellerStoreSchema strips unknown isActive field while keeping isOpen", () => {
      const parsed = updateSellerStoreSchema.parse({
        isOpen: false,
        isActive: true,
      });
      expect(parsed).toEqual({ isOpen: false });
      expect("isActive" in parsed).toBe(false);
    });
  });

  describe("Default status saat pendaftaran Seller & setup Store (2-status terpisah)", () => {
    it("POST /api/auth/register-seller creates Seller account with isActive: true and sets session cookie", async () => {
      const createdSeller = makeSellerUser({ isActive: true });
      const recordedInserts: Array<{
        table: unknown;
        values: Record<string, unknown>;
      }> = [];
      const dbMock = {
        insert: createInsertChain([createdSeller], recordedInserts),
      } as unknown as AppDb;

      mockState.getDb.mockResolvedValueOnce(dbMock);
      mockState.hashPassword.mockResolvedValueOnce("hashed-pw");
      mockState.createSession.mockResolvedValueOnce({
        rawToken: "raw-seller-token",
        expiresAt: new Date("2026-12-13T00:00:00.000Z"),
      });

      const res = await postRegisterSeller(
        makeJsonReq("http://localhost/api/auth/register-seller", "POST", {
          name: "Ani Seller",
          email: "ani@warung.id",
          phone: "081255551111",
          password: "password123",
        }),
      );

      expect(res.status).toBe(201);
      expect(recordedInserts).toHaveLength(1);
      expect(recordedInserts[0].table).toBe(users);
      expect(recordedInserts[0].values).toMatchObject({
        role: "SELLER",
        isActive: true,
      });

      const body = await res.json();
      expect(body.user.isActive).toBe(true);
      expect(body.user.role).toBe("SELLER");
      expect(body.redirectTo).toBe("/seller");
      expect(mockState.createSession).toHaveBeenCalledWith(dbMock, SELLER_ID);
      expect(res.headers.get("set-cookie")).toContain(
        `${SESSION_COOKIE_NAME}=raw-seller-token`,
      );
    });

    it("POST /api/seller/store creates Store with isActive: false and isOpen: true", async () => {
      const buildingSummary = {
        id: BUILDING_ID,
        name: "Tower Alpha",
        slug: "tower-alpha",
        address: "Jl. Sudirman No. 1",
        isActive: true,
      };
      const createdStore = {
        id: STORE_ID,
        sellerId: SELLER_ID,
        buildingId: BUILDING_ID,
        name: "Warung Ani",
        description: null,
        whatsappNumber: "6281255551111",
        logoUrl: null,
        deliveryFee: 0,
        isActive: false,
        isOpen: true,
        createdAt: new Date("2026-12-06T00:00:00.000Z"),
        updatedAt: new Date("2026-12-06T00:00:00.000Z"),
      };
      const recordedInserts: Array<{
        table: unknown;
        values: Record<string, unknown>;
      }> = [];
      const dbMock = {
        select: createSelectChain([[], [buildingSummary]]),
        insert: createInsertChain([createdStore], recordedInserts),
      } as unknown as AppDb;

      mockState.requireSeller.mockResolvedValueOnce({
        ok: true,
        user: makeSellerUser({ isActive: true }),
        db: dbMock,
      });

      const res = await postSellerStore(
        makeJsonReq("http://localhost/api/seller/store", "POST", {
          buildingId: BUILDING_ID,
          name: "Warung Ani",
          whatsappNumber: "081255551111",
        }),
      );

      expect(res.status).toBe(201);
      expect(recordedInserts).toHaveLength(1);
      expect(recordedInserts[0].table).toBe(stores);
      expect(recordedInserts[0].values).toMatchObject({
        sellerId: SELLER_ID,
        buildingId: BUILDING_ID,
        isActive: false,
        isOpen: true,
      });

      const body = await res.json();
      expect(body.store.isActive).toBe(false);
      expect(body.store.isOpen).toBe(true);
    });
  });

  describe("PATCH /api/admin/users/[id] — aktivasi & nonaktivasi akun Seller", () => {
    it("returns auth/RBAC response directly when requireSuperAdmin rejects (401/403)", async () => {
      mockState.requireSuperAdmin.mockResolvedValueOnce({
        ok: false,
        response: Response.json({ error: "Unauthorized" }, { status: 401 }),
      });

      const unauthRes = await patchAdminUser(
        makeJsonReq(`http://localhost/api/admin/users/${SELLER_ID}`, "PATCH", {
          isActive: false,
        }),
        { params: Promise.resolve({ id: SELLER_ID }) },
      );
      expect(unauthRes.status).toBe(401);

      mockState.requireSuperAdmin.mockResolvedValueOnce({
        ok: false,
        response: Response.json({ error: "Forbidden" }, { status: 403 }),
      });

      const forbiddenRes = await patchAdminUser(
        makeJsonReq(`http://localhost/api/admin/users/${SELLER_ID}`, "PATCH", {
          isActive: false,
        }),
        { params: Promise.resolve({ id: SELLER_ID }) },
      );
      expect(forbiddenRes.status).toBe(403);
    });

    it("validates UUID param, request payload, and returns 404 when Seller is missing", async () => {
      const dbMock = {
        select: createSelectChain([[]]),
      } as unknown as AppDb;

      mockState.requireSuperAdmin.mockResolvedValue({
        ok: true,
        user: makeSellerUser({ id: SUPER_ADMIN_ID, role: "SUPER_ADMIN" }),
        db: dbMock,
      });

      const badIdRes = await patchAdminUser(
        makeJsonReq("http://localhost/api/admin/users/not-a-uuid", "PATCH", {
          isActive: false,
        }),
        { params: Promise.resolve({ id: "not-a-uuid" }) },
      );
      expect(badIdRes.status).toBe(400);
      expect((await badIdRes.json()).error).toBe("ID pengguna tidak valid");

      const badBodyRes = await patchAdminUser(
        makeJsonReq(`http://localhost/api/admin/users/${SELLER_ID}`, "PATCH", {
          isActive: "nope",
        }),
        { params: Promise.resolve({ id: SELLER_ID }) },
      );
      expect(badBodyRes.status).toBe(400);

      const notFoundRes = await patchAdminUser(
        makeJsonReq(`http://localhost/api/admin/users/${SELLER_ID}`, "PATCH", {
          isActive: false,
        }),
        { params: Promise.resolve({ id: SELLER_ID }) },
      );
      expect(notFoundRes.status).toBe(404);
      expect((await notFoundRes.json()).error).toBe("Pengguna tidak ditemukan");
    });

    it("deactivating Seller (isActive: false) revokes Seller sessions and cascades to Store, Couriers, and Courier sessions", async () => {
      const existingSeller = makeSellerUser({ isActive: true });
      const deactivatedSeller = makeSellerUser({ isActive: false });
      const updateCalls: UpdateCallRecord[] = [];
      const deletedTables: unknown[] = [];

      const txMock = {
        update: createUpdateChain(
          [[deactivatedSeller], [{ id: STORE_ID }], []],
          updateCalls,
        ),
        select: createSelectChain([
          [{ userId: COURIER_1_ID }, { userId: COURIER_2_ID }],
        ]),
        delete: createDeleteChain(deletedTables),
      };

      const dbMock = {
        select: createSelectChain([[existingSeller]]),
        transaction: vi.fn(
          async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock),
        ),
      } as unknown as AppDb;

      mockState.requireSuperAdmin.mockResolvedValueOnce({
        ok: true,
        user: makeSellerUser({ id: SUPER_ADMIN_ID, role: "SUPER_ADMIN" }),
        db: dbMock,
      });

      const res = await patchAdminUser(
        makeJsonReq(`http://localhost/api/admin/users/${SELLER_ID}`, "PATCH", {
          isActive: false,
        }),
        { params: Promise.resolve({ id: SELLER_ID }) },
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.user.isActive).toBe(false);

      expect(mockState.revokeAllUserSessions).toHaveBeenCalledTimes(1);
      expect(mockState.revokeAllUserSessions).toHaveBeenCalledWith(
        txMock,
        SELLER_ID,
      );

      expect(updateCalls).toHaveLength(3);
      expect(updateCalls[0]).toEqual({
        table: users,
        values: { isActive: false, updatedAt: expect.any(Date) },
      });
      expect(updateCalls[1]).toEqual({
        table: stores,
        values: { isActive: false, updatedAt: expect.any(Date) },
      });
      expect(updateCalls[2]).toEqual({
        table: users,
        values: { isActive: false, updatedAt: expect.any(Date) },
      });
      expect(deletedTables).toEqual([sessions]);
    });

    it("deactivating Seller with Store and NO Couriers skips Courier user updates and Courier session deletion", async () => {
      const existingSeller = makeSellerUser({ isActive: true });
      const deactivatedSeller = makeSellerUser({ isActive: false });
      const updateCalls: UpdateCallRecord[] = [];
      const deletedTables: unknown[] = [];

      const txMock = {
        update: createUpdateChain(
          [[deactivatedSeller], [{ id: STORE_ID }]],
          updateCalls,
        ),
        select: createSelectChain([[]]),
        delete: createDeleteChain(deletedTables),
      };

      const dbMock = {
        select: createSelectChain([[existingSeller]]),
        transaction: vi.fn(
          async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock),
        ),
      } as unknown as AppDb;

      mockState.requireSuperAdmin.mockResolvedValueOnce({
        ok: true,
        user: makeSellerUser({ id: SUPER_ADMIN_ID, role: "SUPER_ADMIN" }),
        db: dbMock,
      });

      const res = await patchAdminUser(
        makeJsonReq(`http://localhost/api/admin/users/${SELLER_ID}`, "PATCH", {
          isActive: false,
        }),
        { params: Promise.resolve({ id: SELLER_ID }) },
      );

      expect(res.status).toBe(200);
      expect(mockState.revokeAllUserSessions).toHaveBeenCalledWith(
        txMock,
        SELLER_ID,
      );
      expect(updateCalls).toHaveLength(2);
      expect(updateCalls[0].table).toBe(users);
      expect(updateCalls[1].table).toBe(stores);
      expect(txMock.select).toHaveBeenCalledTimes(1);
      expect(deletedTables).toEqual([]);
    });

    it("deactivating Seller without Store skips storeCouriers lookup, Courier updates, and session deletion", async () => {
      const existingSeller = makeSellerUser({ isActive: true });
      const deactivatedSeller = makeSellerUser({ isActive: false });
      const updateCalls: UpdateCallRecord[] = [];
      const deletedTables: unknown[] = [];

      const txMock = {
        update: createUpdateChain([[deactivatedSeller], []], updateCalls),
        select: createSelectChain([]),
        delete: createDeleteChain(deletedTables),
      };

      const dbMock = {
        select: createSelectChain([[existingSeller]]),
        transaction: vi.fn(
          async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock),
        ),
      } as unknown as AppDb;

      mockState.requireSuperAdmin.mockResolvedValueOnce({
        ok: true,
        user: makeSellerUser({ id: SUPER_ADMIN_ID, role: "SUPER_ADMIN" }),
        db: dbMock,
      });

      const res = await patchAdminUser(
        makeJsonReq(`http://localhost/api/admin/users/${SELLER_ID}`, "PATCH", {
          isActive: false,
        }),
        { params: Promise.resolve({ id: SELLER_ID }) },
      );

      expect(res.status).toBe(200);
      expect(mockState.revokeAllUserSessions).toHaveBeenCalledWith(
        txMock,
        SELLER_ID,
      );
      expect(updateCalls).toHaveLength(2);
      expect(txMock.select).not.toHaveBeenCalled();
      expect(deletedTables).toEqual([]);
    });

    it("reactivating Seller (isActive: true) does NOT revoke sessions or auto-activate Store/Couriers", async () => {
      const existingSeller = makeSellerUser({ isActive: false });
      const reactivatedSeller = makeSellerUser({ isActive: true });
      const updateCalls: UpdateCallRecord[] = [];
      const deletedTables: unknown[] = [];

      const txMock = {
        update: createUpdateChain([[reactivatedSeller]], updateCalls),
        select: createSelectChain([]),
        delete: createDeleteChain(deletedTables),
      };

      const dbMock = {
        select: createSelectChain([[existingSeller]]),
        transaction: vi.fn(
          async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock),
        ),
      } as unknown as AppDb;

      mockState.requireSuperAdmin.mockResolvedValueOnce({
        ok: true,
        user: makeSellerUser({ id: SUPER_ADMIN_ID, role: "SUPER_ADMIN" }),
        db: dbMock,
      });

      const res = await patchAdminUser(
        makeJsonReq(`http://localhost/api/admin/users/${SELLER_ID}`, "PATCH", {
          isActive: true,
        }),
        { params: Promise.resolve({ id: SELLER_ID }) },
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.user.isActive).toBe(true);

      expect(mockState.revokeAllUserSessions).not.toHaveBeenCalled();
      expect(updateCalls).toEqual([
        {
          table: users,
          values: { isActive: true, updatedAt: expect.any(Date) },
        },
      ]);
      expect(txMock.select).not.toHaveBeenCalled();
      expect(deletedTables).toEqual([]);
    });
  });

  describe("PATCH /api/admin/stores/[id] & PATCH /api/seller/store — moderasi aktif/nonaktif Store", () => {
    it("returns auth/RBAC response directly when requirePlatformOrSuperAdmin rejects", async () => {
      mockState.requirePlatformOrSuperAdmin.mockResolvedValueOnce({
        ok: false,
        response: Response.json({ error: "Unauthorized" }, { status: 401 }),
      });
      const unauthRes = await patchAdminStore(
        makeJsonReq(`http://localhost/api/admin/stores/${STORE_ID}`, "PATCH", {
          isActive: true,
        }),
        { params: Promise.resolve({ id: STORE_ID }) },
      );
      expect(unauthRes.status).toBe(401);

      mockState.requirePlatformOrSuperAdmin.mockResolvedValueOnce({
        ok: false,
        response: Response.json({ error: "Forbidden" }, { status: 403 }),
      });
      const forbiddenRes = await patchAdminStore(
        makeJsonReq(`http://localhost/api/admin/stores/${STORE_ID}`, "PATCH", {
          isActive: true,
        }),
        { params: Promise.resolve({ id: STORE_ID }) },
      );
      expect(forbiddenRes.status).toBe(403);
    });

    it("returns 404 when Store is not found", async () => {
      const dbMock = {} as AppDb;
      mockState.requirePlatformOrSuperAdmin.mockResolvedValueOnce({
        ok: true,
        user: makeSellerUser({ role: "PLATFORM_ADMIN" }),
        db: dbMock,
      });
      mockState.getStoreWithDetailsById.mockResolvedValueOnce(null);

      const res = await patchAdminStore(
        makeJsonReq(`http://localhost/api/admin/stores/${STORE_ID}`, "PATCH", {
          isActive: true,
        }),
        { params: Promise.resolve({ id: STORE_ID }) },
      );

      expect(res.status).toBe(404);
      expect((await res.json()).error).toBe("Store tidak ditemukan");
    });

    it("blocks Store activation (400) when Seller account is inactive and does not update stores", async () => {
      const updateCalls: UpdateCallRecord[] = [];
      const dbMock = {
        update: createUpdateChain([], updateCalls),
      } as unknown as AppDb;

      mockState.requirePlatformOrSuperAdmin.mockResolvedValueOnce({
        ok: true,
        user: makeSellerUser({ role: "PLATFORM_ADMIN" }),
        db: dbMock,
      });
      mockState.getStoreWithDetailsById.mockResolvedValueOnce(
        makeStoreWithDetails({ storeIsActive: false, sellerIsActive: false }),
      );

      const res = await patchAdminStore(
        makeJsonReq(`http://localhost/api/admin/stores/${STORE_ID}`, "PATCH", {
          isActive: true,
        }),
        { params: Promise.resolve({ id: STORE_ID }) },
      );

      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe(
        "Akun Seller sedang nonaktif; aktifkan Seller terlebih dahulu",
      );
      expect(updateCalls).toEqual([]);
    });

    it("activates Store when Seller account is active", async () => {
      const updateCalls: UpdateCallRecord[] = [];
      const dbMock = {
        update: createUpdateChain([[]], updateCalls),
      } as unknown as AppDb;

      mockState.requirePlatformOrSuperAdmin.mockResolvedValueOnce({
        ok: true,
        user: makeSellerUser({ role: "PLATFORM_ADMIN" }),
        db: dbMock,
      });
      mockState.getStoreWithDetailsById
        .mockResolvedValueOnce(
          makeStoreWithDetails({ storeIsActive: false, sellerIsActive: true }),
        )
        .mockResolvedValueOnce(
          makeStoreWithDetails({ storeIsActive: true, sellerIsActive: true }),
        );

      const res = await patchAdminStore(
        makeJsonReq(`http://localhost/api/admin/stores/${STORE_ID}`, "PATCH", {
          isActive: true,
        }),
        { params: Promise.resolve({ id: STORE_ID }) },
      );

      expect(res.status).toBe(200);
      expect((await res.json()).store.isActive).toBe(true);
      expect(updateCalls).toEqual([
        {
          table: stores,
          values: { isActive: true, updatedAt: expect.any(Date) },
        },
      ]);
    });

    it("deactivates Store via admin moderation when Seller is active", async () => {
      const updateCalls: UpdateCallRecord[] = [];
      const dbMock = {
        update: createUpdateChain([[]], updateCalls),
      } as unknown as AppDb;

      mockState.requirePlatformOrSuperAdmin.mockResolvedValueOnce({
        ok: true,
        user: makeSellerUser({ role: "PLATFORM_ADMIN" }),
        db: dbMock,
      });
      mockState.getStoreWithDetailsById
        .mockResolvedValueOnce(
          makeStoreWithDetails({ storeIsActive: true, sellerIsActive: true }),
        )
        .mockResolvedValueOnce(
          makeStoreWithDetails({ storeIsActive: false, sellerIsActive: true }),
        );

      const res = await patchAdminStore(
        makeJsonReq(`http://localhost/api/admin/stores/${STORE_ID}`, "PATCH", {
          isActive: false,
        }),
        { params: Promise.resolve({ id: STORE_ID }) },
      );

      expect(res.status).toBe(200);
      expect((await res.json()).store.isActive).toBe(false);
      expect(updateCalls).toEqual([
        {
          table: stores,
          values: { isActive: false, updatedAt: expect.any(Date) },
        },
      ]);
    });

    it("blocks Seller from self-activating Store via PATCH /api/seller/store (403)", async () => {
      mockState.requireSeller.mockResolvedValueOnce({
        ok: true,
        user: makeSellerUser({ isActive: true }),
        db: {} as AppDb,
      });

      const res = await patchSellerStore(
        makeJsonReq("http://localhost/api/seller/store", "PATCH", {
          isActive: true,
        }),
      );

      expect(res.status).toBe(403);
      expect((await res.json()).error).toBe(
        "Perubahan Building atau status moderasi hanya dapat dilakukan oleh Platform Admin",
      );
    });
  });

  describe("POST /api/auth/login — login Seller aktif vs nonaktif", () => {
    it("rejects inactive Seller login with 403 and does not create a session", async () => {
      const inactiveSeller = {
        ...makeSellerUser({ isActive: false }),
        passwordHash: "hashed-pw",
      };
      const dbMock = {
        select: createSelectChain([[inactiveSeller]]),
      } as unknown as AppDb;

      mockState.getDb.mockResolvedValueOnce(dbMock);
      mockState.verifyPassword.mockResolvedValueOnce(true);

      const res = await postLogin(
        makeJsonReq("http://localhost/api/auth/login", "POST", {
          identifier: "ani@warung.id",
          password: "password123",
        }),
      );

      expect(res.status).toBe(403);
      expect((await res.json()).error).toBe("Akun dinonaktifkan");
      expect(mockState.createSession).not.toHaveBeenCalled();
    });

    it("allows active Seller login, creates session, and returns /seller redirect with cookie", async () => {
      const activeSeller = {
        ...makeSellerUser({ isActive: true }),
        passwordHash: "hashed-pw",
      };
      const dbMock = {
        select: createSelectChain([[activeSeller]]),
      } as unknown as AppDb;

      mockState.getDb.mockResolvedValueOnce(dbMock);
      mockState.verifyPassword.mockResolvedValueOnce(true);
      mockState.createSession.mockResolvedValueOnce({
        rawToken: "login-seller-token",
        expiresAt: new Date("2026-12-13T00:00:00.000Z"),
      });

      const res = await postLogin(
        makeJsonReq("http://localhost/api/auth/login", "POST", {
          identifier: "ani@warung.id",
          password: "password123",
        }),
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.user.isActive).toBe(true);
      expect(body.user.passwordHash).toBeUndefined();
      expect(body.redirectTo).toBe("/seller");
      expect(mockState.createSession).toHaveBeenCalledWith(dbMock, SELLER_ID);
      expect(res.headers.get("set-cookie")).toContain(
        `${SESSION_COOKIE_NAME}=login-seller-token`,
      );
    });
  });

  void buildings;
});
