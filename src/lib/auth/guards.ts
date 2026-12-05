import { NextResponse } from "next/server";
import { getDb, type AppDb } from "@/db";
import type { SafeUser } from "@/db/schema";
import { USER_ROLES, type UserRole } from "@/lib/auth/roles";
import {
  getSessionUser,
  readSessionTokenFromRequest,
} from "@/lib/auth/session";

export type RoleGuardContext =
  | { ok: true; user: SafeUser; db: AppDb }
  | { ok: false; response: NextResponse };

export type SuperAdminContext = RoleGuardContext;

export async function requireRole(
  request: Request,
  allowedRoles: readonly UserRole[],
): Promise<RoleGuardContext> {
  const token = readSessionTokenFromRequest(request);
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const db = await getDb();
  const user = await getSessionUser(db, token);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (!allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { ok: true, user, db };
}

export function requireSuperAdmin(
  request: Request,
): Promise<RoleGuardContext> {
  return requireRole(request, ["SUPER_ADMIN"]);
}

export function requirePlatformOrSuperAdmin(
  request: Request,
): Promise<RoleGuardContext> {
  return requireRole(request, ["SUPER_ADMIN", "PLATFORM_ADMIN"]);
}

export function requireSeller(request: Request): Promise<RoleGuardContext> {
  return requireRole(request, ["SELLER"]);
}

export function requireAuthenticated(
  request: Request,
): Promise<RoleGuardContext> {
  return requireRole(request, USER_ROLES);
}

export function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { code?: unknown; cause?: { code?: unknown } };
  return record.code === "23505" || record.cause?.code === "23505";
}
