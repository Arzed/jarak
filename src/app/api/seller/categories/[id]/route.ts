import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { productCategories } from "@/db/schema";
import { isUniqueViolation, requireSellerStore } from "@/lib/auth/guards";
import { invalidateCatalogPublicCache } from "@/lib/cache/public-cache";
import { parseJsonBody, parseUuidParam } from "@/lib/http";
import { updateCategorySchema } from "@/lib/validators/catalog";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = parseUuidParam(rawId, "ID Product Category tidak valid");
  if (!parsedId.ok) return parsedId.response;

  const body = await parseJsonBody(
    request,
    updateCategorySchema,
    "Data Product Category tidak valid",
  );
  if (!body.ok) return body.response;

  const updateFields: Partial<typeof productCategories.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (body.data.name !== undefined) {
    updateFields.name = body.data.name;
  }
  if (body.data.sortOrder !== undefined) {
    updateFields.sortOrder = body.data.sortOrder;
  }

  try {
    const [updated] = await auth.db
      .update(productCategories)
      .set(updateFields)
      .where(
        and(
          eq(productCategories.id, parsedId.id),
          eq(productCategories.storeId, auth.store.id),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Product Category tidak ditemukan" },
        { status: 404 },
      );
    }

    invalidateCatalogPublicCache({
      storeId: auth.store.id,
      buildingId: auth.store.buildingId,
    });
    return NextResponse.json({ category: updated });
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

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = parseUuidParam(rawId, "ID Product Category tidak valid");
  if (!parsedId.ok) return parsedId.response;

  const [deleted] = await auth.db
    .delete(productCategories)
    .where(
      and(
        eq(productCategories.id, parsedId.id),
        eq(productCategories.storeId, auth.store.id),
      ),
    )
    .returning();

  if (!deleted) {
    return NextResponse.json(
      { error: "Product Category tidak ditemukan" },
      { status: 404 },
    );
  }

  invalidateCatalogPublicCache({
    storeId: auth.store.id,
    buildingId: auth.store.buildingId,
  });
  return NextResponse.json({ category: deleted });
}
