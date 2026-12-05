export const ALL_CATEGORIES_FILTER = "ALL" as const;
export const UNCATEGORIZED_CATEGORY_FILTER = "uncategorized" as const;

export function filterCatalogProducts<
  T extends {
    categoryId: string | null;
    name: string;
    description: string | null;
  },
>(products: T[], options: { categoryId?: string; q?: string } = {}): T[] {
  const needle = options.q?.trim().toLowerCase() ?? "";
  const categoryFilter = options.categoryId?.trim() ?? "";

  return products.filter((product) => {
    if (
      categoryFilter === UNCATEGORIZED_CATEGORY_FILTER &&
      product.categoryId !== null
    ) {
      return false;
    }
    if (
      categoryFilter &&
      categoryFilter !== ALL_CATEGORIES_FILTER &&
      categoryFilter !== UNCATEGORIZED_CATEGORY_FILTER &&
      product.categoryId !== categoryFilter
    ) {
      return false;
    }
    if (!needle) return true;
    return (
      product.name.toLowerCase().includes(needle) ||
      (product.description ?? "").toLowerCase().includes(needle)
    );
  });
}
