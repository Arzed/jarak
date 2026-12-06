import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { classifyIdentifier } from "@/lib/auth/normalize";
import { verifyPassword } from "@/lib/auth/password";
import { ROLE_DASHBOARD_PATH, type UserRole } from "@/lib/auth/roles";
import { attachSessionCookie, createSession } from "@/lib/auth/session";
import { parseJsonBody } from "@/lib/http";
import { loginSchema } from "@/lib/validators/auth";

export async function POST(request: Request) {
  const body = await parseJsonBody(
    request,
    loginSchema,
    "Data masuk tidak valid",
  );
  if (!body.ok) return body.response;

  const { type, value } = classifyIdentifier(body.data.identifier);
  if (type === "phone" && !/^\d{9,15}$/.test(value)) {
    return NextResponse.json(
      { error: "Email/nomor HP atau kata sandi salah" },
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
      { error: "Email/nomor HP atau kata sandi salah" },
      { status: 401 },
    );
  }

  const passwordValid = await verifyPassword(
    body.data.password,
    found.passwordHash,
  );
  if (!passwordValid) {
    return NextResponse.json(
      { error: "Email/nomor HP atau kata sandi salah" },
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
