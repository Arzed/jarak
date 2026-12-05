import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { productVariants } from "@/db/schema";
import { isUniqueViolation, requireSellerStore } from "@/lib/auth/guards";
import { findStoreProductById } from "@/lib/catalog/queries";
import { parseJsonBody, parseUuidParam } from "@/lib/http";
import { createVariantSchema } from "@/lib/validators/catalog";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const { id: rawProductId } = await context.params;
  const parsedProductId = parseUuidParam(rawProductId, "ID Product tidak valid");
  if (!parsedProductId.ok) return parsedProductId.response;

  const body = await parseJsonBody(
    request,
    createVariantSchema,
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

  let nextSortOrder = body.data.sortOrder;
  if (nextSortOrder === undefined) {
    const [last] = await auth.db
      .select({ sortOrder: productVariants.sortOrder })
      .from(productVariants)
      .where(eq(productVariants.productId, ownedProduct.id))
      .orderBy(desc(productVariants.sortOrder))
      .limit(1);
    nextSortOrder = last ? last.sortOrder + 1 : 0;
  }

  try {
    const [created] = await auth.db
      .insert(productVariants)
      .values({
        productId: ownedProduct.id,
        name: body.data.name,
        price: body.data.price,
        isAvailable: body.data.isAvailable ?? true,
        sortOrder: nextSortOrder,
      })
      .returning();

    return NextResponse.json({ variant: created }, { status: 201 });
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
