export interface CatalogCategoryItem {
  id: string;
  storeId: string;
  name: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogProductItem {
  id: string;
  storeId: string;
  categoryId: string | null;
  name: string;
  description: string | null;
  imageUrl: string | null;
  basePrice: number;
  isAvailable: boolean;
  createdAt: string;
  updatedAt: string;
}
