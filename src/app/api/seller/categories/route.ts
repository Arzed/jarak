import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { productCategories } from "@/db/schema";
import { isUniqueViolation, requireSellerStore } from "@/lib/auth/guards";
import { invalidateCatalogPublicCache } from "@/lib/cache/public-cache";
import { listStoreCategories } from "@/lib/catalog/queries";
import { parseJsonBody } from "@/lib/http";
import { createCategorySchema } from "@/lib/validators/catalog";

export async function GET(request: Request) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const categories = await listStoreCategories(auth.db, auth.store.id);
  return NextResponse.json({ categories });
}

export async function POST(request: Request) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(
    request,
    createCategorySchema,
    "Data Product Category tidak valid",
  );
  if (!body.ok) return body.response;

  let nextSortOrder = body.data.sortOrder;
  if (nextSortOrder === undefined) {
    const [last] = await auth.db
      .select({ sortOrder: productCategories.sortOrder })
      .from(productCategories)
      .where(eq(productCategories.storeId, auth.store.id))
      .orderBy(desc(productCategories.sortOrder))
      .limit(1);
    nextSortOrder = last ? last.sortOrder + 1 : 0;
  }

  try {
    const [created] = await auth.db
      .insert(productCategories)
      .values({
        storeId: auth.store.id,
        name: body.data.name,
        sortOrder: nextSortOrder,
      })
      .returning();

    invalidateCatalogPublicCache({
      storeId: auth.store.id,
      buildingId: auth.store.buildingId,
    });
    return NextResponse.json({ category: created }, { status: 201 });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json(
        { error: "Product Category dengan nama tersebut sudah ada di Store ini" },
        { status: 409 },
      );
    }
    throw err;
  }
}
