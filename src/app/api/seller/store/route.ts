import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { buildings, stores } from "@/db/schema";
import { isUniqueViolation, requireSeller } from "@/lib/auth/guards";
import { invalidateStorePublicCache } from "@/lib/cache/public-cache";
import { parseJsonBody } from "@/lib/http";
import { findSellerStoreWithBuilding } from "@/lib/stores/queries";
import {
  createStoreSchema,
  updateSellerStoreSchema,
} from "@/lib/validators/stores";

export async function GET(request: Request) {
  const auth = await requireSeller(request);
  if (!auth.ok) return auth.response;

  const store = await findSellerStoreWithBuilding(auth.db, auth.user.id);
  return NextResponse.json({ store });
}

export async function POST(request: Request) {
  const auth = await requireSeller(request);
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(
    request,
    createStoreSchema,
    "Data warung tidak valid",
  );
  if (!body.ok) return body.response;

  const [existingStore] = await auth.db
    .select({ id: stores.id })
    .from(stores)
    .where(eq(stores.sellerId, auth.user.id))
    .limit(1);

  if (existingStore) {
    return NextResponse.json(
      { error: "Akun penjual sudah memiliki satu warung" },
      { status: 409 },
    );
  }

  const [targetBuilding] = await auth.db
    .select({
      id: buildings.id,
      name: buildings.name,
      slug: buildings.slug,
      address: buildings.address,
      isActive: buildings.isActive,
    })
    .from(buildings)
    .where(
      and(
        eq(buildings.id, body.data.buildingId),
        eq(buildings.isActive, true),
      ),
    )
    .limit(1);

  if (!targetBuilding) {
    return NextResponse.json(
      { error: "Gedung tidak ditemukan atau sedang nonaktif" },
      { status: 400 },
    );
  }

  try {
    const [created] = await auth.db
      .insert(stores)
      .values({
        sellerId: auth.user.id,
        buildingId: targetBuilding.id,
        name: body.data.name,
        description: body.data.description ?? null,
        whatsappNumber: body.data.whatsappNumber,
        logoUrl: body.data.logoUrl ?? null,
        deliveryFee: body.data.deliveryFee,
        isActive: false,
        isOpen: true,
      })
      .returning();

    invalidateStorePublicCache({
      storeId: created.id,
      buildingId: targetBuilding.id,
    });

    return NextResponse.json(
      {
        store: {
          ...created,
          building: targetBuilding,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json(
        { error: "Akun penjual sudah memiliki satu warung" },
        { status: 409 },
      );
    }
    throw err;
  }
}

export async function PATCH(request: Request) {
  const auth = await requireSeller(request);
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

  if (rawBody && typeof rawBody === "object") {
    const record = rawBody as Record<string, unknown>;
    if ("buildingId" in record || "isActive" in record) {
      return NextResponse.json(
        {
          error:
            "Perubahan gedung atau status moderasi hanya dapat dilakukan oleh Admin Platform",
        },
        { status: 403 },
      );
    }
  }

  const parsed = updateSellerStoreSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data warung tidak valid" },
      { status: 400 },
    );
  }

  const [existingStore] = await auth.db
    .select({ id: stores.id })
    .from(stores)
    .where(eq(stores.sellerId, auth.user.id))
    .limit(1);

  if (!existingStore) {
    return NextResponse.json(
      { error: "Warung belum dibuat" },
      { status: 404 },
    );
  }

  const updateFields: Partial<typeof stores.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (parsed.data.name !== undefined) updateFields.name = parsed.data.name;
  if (parsed.data.description !== undefined) {
    updateFields.description = parsed.data.description;
  }
  if (parsed.data.whatsappNumber !== undefined) {
    updateFields.whatsappNumber = parsed.data.whatsappNumber;
  }
  if (parsed.data.logoUrl !== undefined) {
    updateFields.logoUrl = parsed.data.logoUrl;
  }
  if (parsed.data.deliveryFee !== undefined) {
    updateFields.deliveryFee = parsed.data.deliveryFee;
  }
  if (parsed.data.isOpen !== undefined) {
    updateFields.isOpen = parsed.data.isOpen;
  }

  await auth.db
    .update(stores)
    .set(updateFields)
    .where(eq(stores.id, existingStore.id));

  const updated = await findSellerStoreWithBuilding(auth.db, auth.user.id);
  invalidateStorePublicCache({
    storeId: existingStore.id,
    buildingId: updated?.buildingId,
  });

  return NextResponse.json({ store: updated });
}
