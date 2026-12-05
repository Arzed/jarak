export interface PublicBuildingItem {
  id: string;
  name: string;
  slug: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  activeStoreCount: number;
}

export interface PublicMatchedProductItem {
  id: string;
  name: string;
  basePrice: number;
  isAvailable: boolean;
  variantCount: number;
  minVariantPrice: number | null;
}

export interface PublicStoreHeader {
  id: string;
  buildingId: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  deliveryFee: number;
  isOpen: boolean;
}

export interface PublicStoreItem extends PublicStoreHeader {
  productCount: number;
  matchedProducts: PublicMatchedProductItem[];
}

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
