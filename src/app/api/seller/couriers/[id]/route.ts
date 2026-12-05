import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { safeUserColumns, users } from "@/db/schema";
import { isUniqueViolation, requireSellerStore } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { revokeAllUserSessions } from "@/lib/auth/session";
import { findStoreCourierByUserId } from "@/lib/couriers/queries";
import { parseJsonBody, parseUuidParam } from "@/lib/http";
import { updateCourierSchema } from "@/lib/validators/couriers";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = parseUuidParam(rawId, "ID Courier tidak valid");
  if (!parsedId.ok) return parsedId.response;

  const body = await parseJsonBody(
    request,
    updateCourierSchema,
    "Data pembaruan Courier tidak valid",
  );
  if (!body.ok) return body.response;

  const existing = await findStoreCourierByUserId(
    auth.db,
    auth.store.id,
    parsedId.id,
  );
  if (!existing) {
    return NextResponse.json(
      { error: "Courier tidak ditemukan di Store ini" },
      { status: 404 },
    );
  }

  const nextEmail =
    body.data.email !== undefined ? body.data.email : existing.email;
  const nextPhone =
    body.data.phone !== undefined ? body.data.phone : existing.phone;

  if (!nextEmail && !nextPhone) {
    return NextResponse.json(
      { error: "Courier harus memiliki minimal email atau nomor HP" },
      { status: 400 },
    );
  }

  const updateFields: Partial<typeof users.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (body.data.name !== undefined) updateFields.name = body.data.name;
  if (body.data.email !== undefined) updateFields.email = body.data.email;
  if (body.data.phone !== undefined) updateFields.phone = body.data.phone;
  if (body.data.isActive !== undefined) {
    updateFields.isActive = body.data.isActive;
  }
  if (body.data.password !== undefined) {
    updateFields.passwordHash = await hashPassword(body.data.password);
  }

  try {
    const updated = await auth.db.transaction(async (tx) => {
      const [row] = await tx
        .update(users)
        .set(updateFields)
        .where(eq(users.id, existing.id))
        .returning(safeUserColumns);

      if (body.data.isActive === false) {
        await revokeAllUserSessions(tx, existing.id);
      }

      return row;
    });

    return NextResponse.json({ courier: updated });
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
