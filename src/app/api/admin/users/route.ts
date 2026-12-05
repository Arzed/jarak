import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { NextResponse } from "next/server";
import { safeUserColumns, users } from "@/db/schema";
import { isUniqueViolation, requireSuperAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { USER_ROLES, type UserRole } from "@/lib/auth/roles";
import { parseJsonBody } from "@/lib/http";
import { createUserSchema } from "@/lib/validators/users";

export async function GET(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const roleParam = searchParams.get("role");
  const statusParam = searchParams.get("status");
  const qParam = searchParams.get("q")?.trim();

  const conditions: SQL[] = [];

  if (roleParam && (USER_ROLES as readonly string[]).includes(roleParam)) {
    conditions.push(eq(users.role, roleParam as UserRole));
  }
  if (statusParam === "active") {
    conditions.push(eq(users.isActive, true));
  } else if (statusParam === "inactive") {
    conditions.push(eq(users.isActive, false));
  }
  if (qParam) {
    const pattern = `%${qParam}%`;
    const searchCond = or(
      ilike(users.name, pattern),
      ilike(users.email, pattern),
      ilike(users.phone, pattern),
    );
    if (searchCond) conditions.push(searchCond);
  }

  const rows = await auth.db
    .select(safeUserColumns)
    .from(users)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(users.createdAt));

  return NextResponse.json({ users: rows });
}

export async function POST(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(
    request,
    createUserSchema,
    "Data pengguna tidak valid",
  );
  if (!body.ok) return body.response;

  const passwordHash = await hashPassword(body.data.password);

  try {
    const [created] = await auth.db
      .insert(users)
      .values({
        name: body.data.name,
        email: body.data.email ?? null,
        phone: body.data.phone ?? null,
        passwordHash,
        role: body.data.role,
        isActive: body.data.isActive,
      })
      .returning(safeUserColumns);

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json(
        { error: "Email atau nomor HP sudah terdaftar" },
        { status: 409 },
      );
    }
    throw err;
  }
}
