import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { safeUserColumns, users } from "@/db/schema";
import { isUniqueViolation } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { ROLE_DASHBOARD_PATH } from "@/lib/auth/roles";
import { attachSessionCookie, createSession } from "@/lib/auth/session";
import { parseJsonBody } from "@/lib/http";
import { sellerRegisterSchema } from "@/lib/validators/stores";

export async function POST(request: Request) {
  const body = await parseJsonBody(
    request,
    sellerRegisterSchema,
    "Data pendaftaran Seller tidak valid",
  );
  if (!body.ok) return body.response;

  const db = await getDb();
  const passwordHash = await hashPassword(body.data.password);

  try {
    const [created] = await db
      .insert(users)
      .values({
        name: body.data.name,
        email: body.data.email ?? null,
        phone: body.data.phone ?? null,
        passwordHash,
        role: "SELLER",
        isActive: true,
      })
      .returning(safeUserColumns);

    const { rawToken, expiresAt } = await createSession(db, created.id);
    const response = NextResponse.json(
      {
        user: { ...created, role: "SELLER" as const },
        redirectTo: ROLE_DASHBOARD_PATH.SELLER,
      },
      { status: 201 },
    );
    attachSessionCookie(response, rawToken, expiresAt);
    return response;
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
