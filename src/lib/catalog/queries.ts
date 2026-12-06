import { and, asc, desc, eq } from "drizzle-orm";
import type { AppDb } from "@/db";
import {
  productCategories,
  products,
  type ProductCategoryRow,
  type ProductRow,
} from "@/db/schema";

export async function findStoreCategoryById(
  db: AppDb,
  storeId: string,
  categoryId: string,
): Promise<ProductCategoryRow | null> {
  const [category] = await db
    .select()
    .from(productCategories)
    .where(
      and(
        eq(productCategories.id, categoryId),
        eq(productCategories.storeId, storeId),
      ),
    )
    .limit(1);
  return category ?? null;
}

export async function findStoreProductById(
  db: AppDb,
  storeId: string,
  productId: string,
): Promise<ProductRow | null> {
  const [product] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, productId), eq(products.storeId, storeId)))
    .limit(1);
  return product ?? null;
}

export async function listStoreCategories(
  db: AppDb,
  storeId: string,
): Promise<ProductCategoryRow[]> {
  return db
    .select()
    .from(productCategories)
    .where(eq(productCategories.storeId, storeId))
    .orderBy(
      asc(productCategories.sortOrder),
      asc(productCategories.createdAt),
    );
}

export async function listStoreProducts(
  db: AppDb,
  storeId: string,
): Promise<ProductRow[]> {
  return db
    .select()
    .from(products)
    .where(eq(products.storeId, storeId))
    .orderBy(desc(products.createdAt), asc(products.name));
}

export async function listStoreCatalog(db: AppDb, storeId: string) {
  const [categories, storeProducts] = await Promise.all([
    listStoreCategories(db, storeId),
    listStoreProducts(db, storeId),
  ]);
  return { categories, products: storeProducts };
}
