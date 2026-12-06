"use client";

export interface SavedBuyerProfile {
  buyerName: string;
  deliveryPointsByBuilding: Record<string, string>;
}

const STORAGE_KEY = "jarak_buyer_profile_v1";

const EMPTY_PROFILE: SavedBuyerProfile = {
  buyerName: "",
  deliveryPointsByBuilding: {},
};

export function loadBuyerProfile(): SavedBuyerProfile {
  if (typeof window === "undefined") return EMPTY_PROFILE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PROFILE;
    const parsed = JSON.parse(raw) as Partial<SavedBuyerProfile>;
    const buyerName =
      typeof parsed.buyerName === "string" ? parsed.buyerName : "";
    const deliveryPointsByBuilding: Record<string, string> = {};
    if (
      parsed.deliveryPointsByBuilding &&
      typeof parsed.deliveryPointsByBuilding === "object" &&
      !Array.isArray(parsed.deliveryPointsByBuilding)
    ) {
      for (const [slug, value] of Object.entries(
        parsed.deliveryPointsByBuilding,
      )) {
        if (typeof slug === "string" && typeof value === "string") {
          deliveryPointsByBuilding[slug] = value;
        }
      }
    }
    return { buyerName, deliveryPointsByBuilding };
  } catch {
    return EMPTY_PROFILE;
  }
}

export function getSavedBuyerCheckoutDefaults(buildingSlug: string | null): {
  buyerName: string;
  deliveryPoint: string;
} {
  const profile = loadBuyerProfile();
  return {
    buyerName: profile.buyerName,
    deliveryPoint:
      buildingSlug && profile.deliveryPointsByBuilding[buildingSlug]
        ? profile.deliveryPointsByBuilding[buildingSlug]
        : "",
  };
}

export function saveBuyerCheckoutProfile(input: {
  buyerName: string;
  buildingSlug: string;
  deliveryPoint: string;
}): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadBuyerProfile();
    const next: SavedBuyerProfile = {
      buyerName: input.buyerName.trim(),
      deliveryPointsByBuilding: {
        ...current.deliveryPointsByBuilding,
        [input.buildingSlug]: input.deliveryPoint.trim(),
      },
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}
