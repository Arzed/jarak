import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { NextResponse } from "next/server";
import { safeUserColumns, users } from "@/db/schema";
import { isUniqueViolation, requireSuperAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { USER_ROLES, type UserRole } from "@/lib/auth/roles";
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

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid" },
      { status: 400 },
    );
  }

  const parsed = createUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pengguna tidak valid" },
      { status: 400 },
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);

  try {
    const [created] = await auth.db
      .insert(users)
      .values({
        name: parsed.data.name,
        email: parsed.data.email ?? null,
        phone: parsed.data.phone ?? null,
        passwordHash,
        role: parsed.data.role,
        isActive: parsed.data.isActive,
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
