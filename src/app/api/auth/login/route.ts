import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { classifyIdentifier } from "@/lib/auth/normalize";
import { verifyPassword } from "@/lib/auth/password";
import { ROLE_DASHBOARD_PATH, type UserRole } from "@/lib/auth/roles";
import { attachSessionCookie, createSession } from "@/lib/auth/session";
import { loginSchema } from "@/lib/validators/auth";

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid" },
      { status: 400 },
    );
  }

  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data login tidak valid" },
      { status: 400 },
    );
  }

  const { type, value } = classifyIdentifier(parsed.data.identifier);
  if (type === "phone" && !/^\d{9,15}$/.test(value)) {
    return NextResponse.json(
      { error: "Email/nomor HP atau password salah" },
      { status: 401 },
    );
  }

  const db = await getDb();
  const [found] = await db
    .select()
    .from(users)
    .where(type === "email" ? eq(users.email, value) : eq(users.phone, value))
    .limit(1);

  if (!found) {
    return NextResponse.json(
      { error: "Email/nomor HP atau password salah" },
      { status: 401 },
    );
  }

  const passwordValid = await verifyPassword(
    parsed.data.password,
    found.passwordHash,
  );
  if (!passwordValid) {
    return NextResponse.json(
      { error: "Email/nomor HP atau password salah" },
      { status: 401 },
    );
  }

  if (!found.isActive) {
    return NextResponse.json(
      { error: "Akun dinonaktifkan" },
      { status: 403 },
    );
  }

  const { rawToken, expiresAt } = await createSession(db, found.id);
  const { passwordHash: omitted, ...safeUser } = found;
  void omitted;
  const role = safeUser.role as UserRole;

  const response = NextResponse.json({
    user: { ...safeUser, role },
    redirectTo: ROLE_DASHBOARD_PATH[role],
  });
  attachSessionCookie(response, rawToken, expiresAt);
  return response;
}
