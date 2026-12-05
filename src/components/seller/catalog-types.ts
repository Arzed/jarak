export interface CatalogCategoryItem {
  id: string;
  storeId: string;
  name: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogProductVariantItem {
  id: string;
  productId: string;
  name: string;
  price: number;
  isAvailable: boolean;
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
  variants: CatalogProductVariantItem[];
}
