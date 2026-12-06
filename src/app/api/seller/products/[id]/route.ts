import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { products } from "@/db/schema";
import { requireSellerStore } from "@/lib/auth/guards";
import { invalidateCatalogPublicCache } from "@/lib/cache/public-cache";
import {
  findStoreCategoryById,
  getStoreProductWithVariants,
} from "@/lib/catalog/queries";
import { parseJsonBody, parseUuidParam } from "@/lib/http";
import { updateProductSchema } from "@/lib/validators/catalog";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = parseUuidParam(rawId, "ID Product tidak valid");
  if (!parsedId.ok) return parsedId.response;

  const product = await getStoreProductWithVariants(
    auth.db,
    auth.store.id,
    parsedId.id,
  );
  if (!product) {
    return NextResponse.json(
      { error: "Product tidak ditemukan" },
      { status: 404 },
    );
  }

  return NextResponse.json({ product });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = parseUuidParam(rawId, "ID Product tidak valid");
  if (!parsedId.ok) return parsedId.response;

  const body = await parseJsonBody(
    request,
    updateProductSchema,
    "Data Product tidak valid",
  );
  if (!body.ok) return body.response;

  if (body.data.categoryId) {
    const ownedCategory = await findStoreCategoryById(
      auth.db,
      auth.store.id,
      body.data.categoryId,
    );
    if (!ownedCategory) {
      return NextResponse.json(
        { error: "Product Category tidak ditemukan di Store ini" },
        { status: 404 },
      );
    }
  }

  const updateFields: Partial<typeof products.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (body.data.name !== undefined) updateFields.name = body.data.name;
  if (body.data.description !== undefined) {
    updateFields.description = body.data.description;
  }
  if (body.data.imageUrl !== undefined) {
    updateFields.imageUrl = body.data.imageUrl;
  }
  if (body.data.categoryId !== undefined) {
    updateFields.categoryId = body.data.categoryId;
  }
  if (body.data.basePrice !== undefined) {
    updateFields.basePrice = body.data.basePrice;
  }
  if (body.data.isAvailable !== undefined) {
    updateFields.isAvailable = body.data.isAvailable;
  }

  const [updated] = await auth.db
    .update(products)
    .set(updateFields)
    .where(
      and(eq(products.id, parsedId.id), eq(products.storeId, auth.store.id)),
    )
    .returning();

  if (!updated) {
    return NextResponse.json(
      { error: "Product tidak ditemukan" },
      { status: 404 },
    );
  }

  invalidateCatalogPublicCache({
    storeId: auth.store.id,
    buildingId: auth.store.buildingId,
  });

  const product = await getStoreProductWithVariants(
    auth.db,
    auth.store.id,
    updated.id,
  );
  return NextResponse.json({ product });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = parseUuidParam(rawId, "ID Product tidak valid");
  if (!parsedId.ok) return parsedId.response;

  const [deleted] = await auth.db
    .delete(products)
    .where(
      and(eq(products.id, parsedId.id), eq(products.storeId, auth.store.id)),
    )
    .returning();

  if (!deleted) {
    return NextResponse.json(
      { error: "Product tidak ditemukan" },
      { status: 404 },
    );
  }

  invalidateCatalogPublicCache({
    storeId: auth.store.id,
    buildingId: auth.store.buildingId,
  });

  return NextResponse.json({ product: deleted });
}
