import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { productVariants } from "@/db/schema";
import {
  isUniqueViolation,
  requireSellerStoreProduct,
} from "@/lib/auth/guards";
import { invalidateCatalogPublicCache } from "@/lib/cache/public-cache";
import { parseJsonBody } from "@/lib/http";
import { createVariantSchema } from "@/lib/validators/catalog";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id: rawProductId } = await context.params;
  const auth = await requireSellerStoreProduct(request, rawProductId);
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(
    request,
    createVariantSchema,
    "Data Product Variant tidak valid",
  );
  if (!body.ok) return body.response;

  let nextSortOrder = body.data.sortOrder;
  if (nextSortOrder === undefined) {
    const [last] = await auth.db
      .select({ sortOrder: productVariants.sortOrder })
      .from(productVariants)
      .where(eq(productVariants.productId, auth.product.id))
      .orderBy(desc(productVariants.sortOrder))
      .limit(1);
    nextSortOrder = last ? last.sortOrder + 1 : 0;
  }

  try {
    const [created] = await auth.db
      .insert(productVariants)
      .values({
        productId: auth.product.id,
        name: body.data.name,
        price: body.data.price,
        isAvailable: body.data.isAvailable ?? true,
        sortOrder: nextSortOrder,
      })
      .returning();

    invalidateCatalogPublicCache({
      storeId: auth.store.id,
      buildingId: auth.store.buildingId,
    });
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
