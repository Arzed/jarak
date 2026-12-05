import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { AppDb } from "@/db";
import {
  productCategories,
  products,
  productVariants,
  type ProductCategoryRow,
  type ProductRow,
  type ProductVariantRow,
} from "@/db/schema";

export type ProductWithVariants = ProductRow & {
  variants: ProductVariantRow[];
};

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

async function attachVariantsToProducts(
  db: AppDb,
  productRows: ProductRow[],
): Promise<ProductWithVariants[]> {
  if (productRows.length === 0) return [];

  const productIds = productRows.map((p) => p.id);
  const variantRows = await db
    .select()
    .from(productVariants)
    .where(inArray(productVariants.productId, productIds))
    .orderBy(asc(productVariants.sortOrder), asc(productVariants.createdAt));

  const variantsByProductId = new Map<string, ProductVariantRow[]>();
  for (const variant of variantRows) {
    const existing = variantsByProductId.get(variant.productId);
    if (existing) {
      existing.push(variant);
    } else {
      variantsByProductId.set(variant.productId, [variant]);
    }
  }

  return productRows.map((product) => ({
    ...product,
    variants: variantsByProductId.get(product.id) ?? [],
  }));
}

export async function listStoreProductsWithVariants(
  db: AppDb,
  storeId: string,
): Promise<ProductWithVariants[]> {
  const productRows = await db
    .select()
    .from(products)
    .where(eq(products.storeId, storeId))
    .orderBy(desc(products.createdAt), asc(products.name));

  return attachVariantsToProducts(db, productRows);
}

export async function getStoreProductWithVariants(
  db: AppDb,
  storeId: string,
  productId: string,
): Promise<ProductWithVariants | null> {
  const [product] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, productId), eq(products.storeId, storeId)))
    .limit(1);

  if (!product) return null;
  const [withVariants] = await attachVariantsToProducts(db, [product]);
  return withVariants ?? null;
}

export async function listStoreCatalog(db: AppDb, storeId: string) {
  const [categories, storeProducts] = await Promise.all([
    listStoreCategories(db, storeId),
    listStoreProductsWithVariants(db, storeId),
  ]);
  return { categories, products: storeProducts };
}
