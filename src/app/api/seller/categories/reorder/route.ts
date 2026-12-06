import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { productCategories } from "@/db/schema";
import { requireSellerStore } from "@/lib/auth/guards";
import { invalidateCatalogPublicCache } from "@/lib/cache/public-cache";
import { listStoreCategories } from "@/lib/catalog/queries";
import { parseJsonBody } from "@/lib/http";
import { reorderCategoriesSchema } from "@/lib/validators/catalog";

export async function PATCH(request: Request) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(
    request,
    reorderCategoriesSchema,
    "Urutan Product Category tidak valid",
  );
  if (!body.ok) return body.response;

  const existing = await listStoreCategories(auth.db, auth.store.id);
  const existingIds = new Set(existing.map((c) => c.id));

  for (const id of body.data.categoryIds) {
    if (!existingIds.has(id)) {
      return NextResponse.json(
        { error: "Product Category tidak ditemukan di Store ini" },
        { status: 404 },
      );
    }
  }

  if (body.data.categoryIds.length !== existing.length) {
    return NextResponse.json(
      { error: "Daftar Product Category harus mencakup seluruh kategori Store" },
      { status: 400 },
    );
  }

  const now = new Date();
  await auth.db.transaction(async (tx) => {
    for (const [index, categoryId] of body.data.categoryIds.entries()) {
      await tx
        .update(productCategories)
        .set({ sortOrder: index, updatedAt: now })
        .where(
          and(
            eq(productCategories.id, categoryId),
            eq(productCategories.storeId, auth.store.id),
          ),
        );
    }
  });

  invalidateCatalogPublicCache({
    storeId: auth.store.id,
    buildingId: auth.store.buildingId,
  });
  const categories = await listStoreCategories(auth.db, auth.store.id);
  return NextResponse.json({ categories });
}
