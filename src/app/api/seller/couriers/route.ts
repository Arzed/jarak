import { NextResponse } from "next/server";
import { safeUserColumns, storeCouriers, users } from "@/db/schema";
import { isUniqueViolation, requireSellerStore } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { listStoreCouriers } from "@/lib/couriers/queries";
import { parseJsonBody } from "@/lib/http";
import { createCourierSchema } from "@/lib/validators/couriers";

export async function GET(request: Request) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const couriers = await listStoreCouriers(auth.db, auth.store.id);
  return NextResponse.json({ couriers });
}

export async function POST(request: Request) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(
    request,
    createCourierSchema,
    "Data Courier tidak valid",
  );
  if (!body.ok) return body.response;

  const passwordHash = await hashPassword(body.data.password);

  try {
    const created = await auth.db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          name: body.data.name,
          email: body.data.email ?? null,
          phone: body.data.phone ?? null,
          passwordHash,
          role: "COURIER",
          isActive: true,
        })
        .returning(safeUserColumns);

      await tx.insert(storeCouriers).values({
        storeId: auth.store.id,
        userId: user.id,
      });

      return user;
    });

    return NextResponse.json({ courier: created }, { status: 201 });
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
