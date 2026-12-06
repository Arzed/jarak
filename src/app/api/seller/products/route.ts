import { NextResponse } from "next/server";
import { products } from "@/db/schema";
import { requireSellerStore } from "@/lib/auth/guards";
import { invalidateCatalogPublicCache } from "@/lib/cache/public-cache";
import {
  findStoreCategoryById,
  listStoreProductsWithVariants,
} from "@/lib/catalog/queries";
import { parseJsonBody } from "@/lib/http";
import { createProductSchema } from "@/lib/validators/catalog";

export async function GET(request: Request) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const storeProducts = await listStoreProductsWithVariants(
    auth.db,
    auth.store.id,
  );
  return NextResponse.json({ products: storeProducts });
}

export async function POST(request: Request) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(
    request,
    createProductSchema,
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

  const [created] = await auth.db
    .insert(products)
    .values({
      storeId: auth.store.id,
      categoryId: body.data.categoryId ?? null,
      name: body.data.name,
      description: body.data.description ?? null,
      imageUrl: body.data.imageUrl ?? null,
      basePrice: body.data.basePrice,
      isAvailable: body.data.isAvailable ?? true,
    })
    .returning();

  invalidateCatalogPublicCache({
    storeId: auth.store.id,
    buildingId: auth.store.buildingId,
  });

  return NextResponse.json(
    { product: { ...created, variants: [] } },
    { status: 201 },
  );
}
