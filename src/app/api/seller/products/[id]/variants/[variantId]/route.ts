import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { productVariants } from "@/db/schema";
import { isUniqueViolation, requireSellerStore } from "@/lib/auth/guards";
import { findStoreProductById } from "@/lib/catalog/queries";
import { parseJsonBody, parseUuidParam } from "@/lib/http";
import { updateVariantSchema } from "@/lib/validators/catalog";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; variantId: string }> },
) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const { id: rawProductId, variantId: rawVariantId } = await context.params;
  const parsedProductId = parseUuidParam(rawProductId, "ID Product tidak valid");
  if (!parsedProductId.ok) return parsedProductId.response;

  const parsedVariantId = parseUuidParam(
    rawVariantId,
    "ID Product Variant tidak valid",
  );
  if (!parsedVariantId.ok) return parsedVariantId.response;

  const body = await parseJsonBody(
    request,
    updateVariantSchema,
    "Data Product Variant tidak valid",
  );
  if (!body.ok) return body.response;

  const ownedProduct = await findStoreProductById(
    auth.db,
    auth.store.id,
    parsedProductId.id,
  );
  if (!ownedProduct) {
    return NextResponse.json(
      { error: "Product tidak ditemukan" },
      { status: 404 },
    );
  }

  const updateFields: Partial<typeof productVariants.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (body.data.name !== undefined) updateFields.name = body.data.name;
  if (body.data.price !== undefined) updateFields.price = body.data.price;
  if (body.data.isAvailable !== undefined) {
    updateFields.isAvailable = body.data.isAvailable;
  }
  if (body.data.sortOrder !== undefined) {
    updateFields.sortOrder = body.data.sortOrder;
  }

  try {
    const [updated] = await auth.db
      .update(productVariants)
      .set(updateFields)
      .where(
        and(
          eq(productVariants.id, parsedVariantId.id),
          eq(productVariants.productId, ownedProduct.id),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Product Variant tidak ditemukan" },
        { status: 404 },
      );
    }

    return NextResponse.json({ variant: updated });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json(
        { error: "Product Variant dengan nama tersebut sudah ada" },
        { status: 409 },
      );
    }
    throw err;
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; variantId: string }> },
) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const { id: rawProductId, variantId: rawVariantId } = await context.params;
  const parsedProductId = parseUuidParam(rawProductId, "ID Product tidak valid");
  if (!parsedProductId.ok) return parsedProductId.response;

  const parsedVariantId = parseUuidParam(
    rawVariantId,
    "ID Product Variant tidak valid",
  );
  if (!parsedVariantId.ok) return parsedVariantId.response;

  const ownedProduct = await findStoreProductById(
    auth.db,
    auth.store.id,
    parsedProductId.id,
  );
  if (!ownedProduct) {
    return NextResponse.json(
      { error: "Product tidak ditemukan" },
      { status: 404 },
    );
  }

  const [deleted] = await auth.db
    .delete(productVariants)
    .where(
      and(
        eq(productVariants.id, parsedVariantId.id),
        eq(productVariants.productId, ownedProduct.id),
      ),
    )
    .returning();

  if (!deleted) {
    return NextResponse.json(
      { error: "Product Variant tidak ditemukan" },
      { status: 404 },
    );
  }

  return NextResponse.json({ variant: deleted });
}
