import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { UNCATEGORIZED_CATEGORY_FILTER } from "@/lib/buyer/filters";
import { getPublicStoreCatalog } from "@/lib/buyer/queries";
import { parseUuidParam } from "@/lib/http";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string; storeId: string }> },
) {
  const { slug, storeId } = await context.params;
  const parsedStoreId = parseUuidParam(storeId, "ID Store tidak valid");
  if (!parsedStoreId.ok) return parsedStoreId.response;

  const url = new URL(request.url);
  const rawCategoryId = url.searchParams.get("categoryId")?.trim() ?? undefined;
  if (rawCategoryId && rawCategoryId !== UNCATEGORIZED_CATEGORY_FILTER) {
    const parsedCat = parseUuidParam(
      rawCategoryId,
      "ID Product Category tidak valid",
    );
    if (!parsedCat.ok) return parsedCat.response;
  }

  const q = url.searchParams.get("q") ?? undefined;
  const db = await getDb();
  const catalog = await getPublicStoreCatalog(db, slug, parsedStoreId.id, {
    categoryId: rawCategoryId,
    q,
  });

  if (!catalog) {
    return NextResponse.json(
      { error: "Store tidak ditemukan atau sedang nonaktif" },
      { status: 404 },
    );
  }

  return NextResponse.json(catalog);
}
