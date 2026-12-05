import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { safeUserColumns, sessions, users } from "@/db/schema";
import { isUniqueViolation, requireSuperAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { updateUserSchema } from "@/lib/validators/users";

const uuidSchema = z.string().uuid("ID pengguna tidak valid");

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const idParsed = uuidSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json(
      { error: "ID pengguna tidak valid" },
      { status: 400 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid" },
      { status: 400 },
    );
  }

  const parsed = updateUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pembaruan tidak valid" },
      { status: 400 },
    );
  }

  if (id === auth.user.id) {
    if (parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "Tidak dapat menonaktifkan akun sendiri" },
        { status: 400 },
      );
    }
    if (parsed.data.role && parsed.data.role !== "SUPER_ADMIN") {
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
    parsed.data.email !== undefined ? parsed.data.email : existing.email;
  const nextPhone =
    parsed.data.phone !== undefined ? parsed.data.phone : existing.phone;

  if (!nextEmail && !nextPhone) {
    return NextResponse.json(
      { error: "Pengguna harus memiliki minimal email atau nomor HP" },
      { status: 400 },
    );
  }

  const updateFields: Partial<typeof users.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (parsed.data.name !== undefined) updateFields.name = parsed.data.name;
  if (parsed.data.email !== undefined) updateFields.email = parsed.data.email;
  if (parsed.data.phone !== undefined) updateFields.phone = parsed.data.phone;
  if (parsed.data.role !== undefined) updateFields.role = parsed.data.role;
  if (parsed.data.isActive !== undefined) {
    updateFields.isActive = parsed.data.isActive;
  }
  if (parsed.data.password !== undefined) {
    updateFields.passwordHash = await hashPassword(parsed.data.password);
  }

  try {
    const updated = await auth.db.transaction(async (tx) => {
      const [row] = await tx
        .update(users)
        .set(updateFields)
        .where(eq(users.id, id))
        .returning(safeUserColumns);

      if (parsed.data.isActive === false) {
        await tx.delete(sessions).where(eq(sessions.userId, id));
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
