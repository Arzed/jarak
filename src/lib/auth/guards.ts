import { NextResponse } from "next/server";
import { getDb, type AppDb } from "@/db";
import type { SafeUser } from "@/db/schema";
import {
  getSessionUser,
  readSessionTokenFromRequest,
} from "@/lib/auth/session";

export type SuperAdminContext =
  | { ok: true; user: SafeUser; db: AppDb }
  | { ok: false; response: NextResponse };

export async function requireSuperAdmin(
  request: Request,
): Promise<SuperAdminContext> {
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

  if (user.role !== "SUPER_ADMIN") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { ok: true, user, db };
}

export function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { code?: unknown; cause?: { code?: unknown } };
  return record.code === "23505" || record.cause?.code === "23505";
}
