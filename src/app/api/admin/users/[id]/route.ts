import { eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import {
  safeUserColumns,
  sessions,
  storeCouriers,
  stores,
  users,
} from "@/db/schema";
import { isUniqueViolation, requireSuperAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { revokeAllUserSessions } from "@/lib/auth/session";
import { parseJsonBody, parseUuidParam } from "@/lib/http";
import { updateUserSchema } from "@/lib/validators/users";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const idParsed = parseUuidParam(id, "ID pengguna tidak valid");
  if (!idParsed.ok) return idParsed.response;

  const body = await parseJsonBody(
    request,
    updateUserSchema,
    "Data pembaruan tidak valid",
  );
  if (!body.ok) return body.response;

  if (id === auth.user.id) {
    if (body.data.isActive === false) {
      return NextResponse.json(
        { error: "Tidak dapat menonaktifkan akun sendiri" },
        { status: 400 },
      );
    }
    if (body.data.role && body.data.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Tidak dapat menurunkan role akun sendiri" },
        { status: 400 },
      );
    }
  }

  const [existing] = await auth.db
    .select(safeUserColumns)
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  if (!existing) {
    return NextResponse.json(
      { error: "Pengguna tidak ditemukan" },
      { status: 404 },
    );
  }

  const nextEmail =
    body.data.email !== undefined ? body.data.email : existing.email;
  const nextPhone =
    body.data.phone !== undefined ? body.data.phone : existing.phone;

  if (!nextEmail && !nextPhone) {
    return NextResponse.json(
      { error: "Pengguna harus memiliki minimal email atau nomor HP" },
      { status: 400 },
    );
  }

  const updateFields: Partial<typeof users.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (body.data.name !== undefined) updateFields.name = body.data.name;
  if (body.data.email !== undefined) updateFields.email = body.data.email;
  if (body.data.phone !== undefined) updateFields.phone = body.data.phone;
  if (body.data.role !== undefined) updateFields.role = body.data.role;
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
        .where(eq(users.id, id))
        .returning(safeUserColumns);

      if (body.data.isActive === false) {
        await revokeAllUserSessions(tx, id);
        const deactivatedStores = await tx
          .update(stores)
          .set({ isActive: false, updatedAt: new Date() })
          .where(eq(stores.sellerId, id))
          .returning({ id: stores.id });

        if (deactivatedStores.length > 0) {
          const storeIds = deactivatedStores.map((s) => s.id);
          const courierLinks = await tx
            .select({ userId: storeCouriers.userId })
            .from(storeCouriers)
            .where(inArray(storeCouriers.storeId, storeIds));

          if (courierLinks.length > 0) {
            const courierUserIds = courierLinks.map((c) => c.userId);
            await tx
              .update(users)
              .set({ isActive: false, updatedAt: new Date() })
              .where(inArray(users.id, courierUserIds));
            await tx
              .delete(sessions)
              .where(inArray(sessions.userId, courierUserIds));
          }
        }
      }

      return row;
    });

    return NextResponse.json({ user: updated });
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
