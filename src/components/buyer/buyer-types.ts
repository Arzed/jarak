export type {
  PublicBestsellerProductRecord as PublicBestsellerProductItem,
  PublicBuildingRecord as PublicBuildingItem,
  PublicMatchedProductRecord as PublicMatchedProductItem,
  PublicStoreHeader,
  PublicStoreRecord as PublicStoreItem,
} from "@/lib/buyer/queries";

export interface PublicCategoryItem {
  id: string;
  name: string;
  sortOrder: number;
}

export interface PublicVariantItem {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
  sortOrder: number;
}

export interface PublicProductItem {
  id: string;
  categoryId: string | null;
  name: string;
  description: string | null;
  imageUrl: string | null;
  basePrice: number;
  isAvailable: boolean;
  variants: PublicVariantItem[];
}
