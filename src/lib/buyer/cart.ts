"use client";

import { useEffect, useSyncExternalStore } from "react";

export interface CartLine {
  key: string;
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  notes: string;
}

export interface BuyerCart {
  buildingSlug: string | null;
  buildingName: string | null;
  storeId: string | null;
  storeName: string | null;
  storeWhatsapp: string | null;
  deliveryFee: number;
  lines: CartLine[];
}

export interface CartStoreTarget {
  buildingSlug: string;
  buildingName: string;
  storeId: string;
  storeName: string;
  storeWhatsapp?: string | null;
  deliveryFee: number;
}

export interface CartLineInput {
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  notes: string;
}

const STORAGE_KEY = "jarak_buyer_cart_v1";

const EMPTY_CART: BuyerCart = {
  buildingSlug: null,
  buildingName: null,
  storeId: null,
  storeName: null,
  storeWhatsapp: null,
  deliveryFee: 0,
  lines: [],
};

let currentCart: BuyerCart = EMPTY_CART;
let cartInitialized = false;
const listeners = new Set<() => void>();

export function buildCartLineKey(productId: string): string {
  return productId;
}

function emitCart(next: BuyerCart) {
  currentCart = next;
  if (typeof window !== "undefined") {
    try {
      if (next.lines.length === 0) {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      }
    } catch {
      // Ignore storage quota errors
    }
  }
  for (const listener of listeners) {
    listener();
  }
}

function readSavedCart(): BuyerCart {
  if (typeof window === "undefined") return EMPTY_CART;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_CART;
    const parsed = JSON.parse(raw) as Partial<BuyerCart>;
    if (
      typeof parsed.storeId !== "string" ||
      typeof parsed.storeName !== "string" ||
      typeof parsed.buildingSlug !== "string" ||
      typeof parsed.buildingName !== "string" ||
      typeof parsed.deliveryFee !== "number" ||
      !Array.isArray(parsed.lines)
    ) {
      return EMPTY_CART;
    }
    const validLinesByProductId = new Map<string, CartLine>();
    for (const line of parsed.lines) {
      if (
        line &&
        typeof line.productId === "string" &&
        typeof line.productName === "string" &&
        typeof line.unitPrice === "number" &&
        typeof line.quantity === "number" &&
        line.quantity > 0
      ) {
        const normalizedKey = buildCartLineKey(line.productId);
        const notes = typeof line.notes === "string" ? line.notes : "";
        const existing = validLinesByProductId.get(normalizedKey);
        if (existing) {
          existing.quantity = Math.min(99, existing.quantity + line.quantity);
          if (!existing.notes && notes) existing.notes = notes;
        } else {
          validLinesByProductId.set(normalizedKey, {
            key: normalizedKey,
            productId: line.productId,
            productName: line.productName,
            unitPrice: line.unitPrice,
            quantity: Math.min(99, line.quantity),
            notes,
          });
        }
      }
    }
    const validLines = Array.from(validLinesByProductId.values());
    if (validLines.length === 0) return EMPTY_CART;
    return {
      buildingSlug: parsed.buildingSlug,
      buildingName: parsed.buildingName,
      storeId: parsed.storeId,
      storeName: parsed.storeName,
      storeWhatsapp:
        typeof parsed.storeWhatsapp === "string" ? parsed.storeWhatsapp : null,
      deliveryFee: parsed.deliveryFee,
      lines: validLines,
    };
  } catch {
    return EMPTY_CART;
  }
}

function ensureLoadedFromStorage(): BuyerCart {
  if (!cartInitialized && typeof window !== "undefined") {
    cartInitialized = true;
    currentCart = readSavedCart();
  }
  return currentCart;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): BuyerCart {
  return currentCart;
}

function getServerSnapshot(): BuyerCart {
  return EMPTY_CART;
}

function mergeLine(existingLines: CartLine[], input: CartLineInput): CartLine[] {
  const key = buildCartLineKey(input.productId);
  const existing = existingLines.find((l) => l.key === key);
  const trimmedNotes = input.notes.trim();

  if (!existing) {
    return [
      ...existingLines,
      {
        key,
        productId: input.productId,
        productName: input.productName,
        unitPrice: input.unitPrice,
        quantity: input.quantity,
        notes: trimmedNotes,
      },
    ];
  }

  return existingLines.map((line) =>
    line.key === key
      ? {
          ...line,
          productName: input.productName,
          unitPrice: input.unitPrice,
          quantity: Math.min(99, line.quantity + input.quantity),
          notes: trimmedNotes || line.notes,
        }
      : line,
  );
}

export function addLineToCart(
  target: CartStoreTarget,
  line: CartLineInput,
): { ok: true } | { ok: false; conflict: { currentStoreName: string } } {
  const active = ensureLoadedFromStorage();
  if (
    active.storeId &&
    active.storeId !== target.storeId &&
    active.lines.length > 0
  ) {
    return {
      ok: false,
      conflict: { currentStoreName: active.storeName ?? "Warung lain" },
    };
  }

  emitCart({
    buildingSlug: target.buildingSlug,
    buildingName: target.buildingName,
    storeId: target.storeId,
    storeName: target.storeName,
    storeWhatsapp: target.storeWhatsapp ?? active.storeWhatsapp ?? null,
    deliveryFee: target.deliveryFee,
    lines: mergeLine(active.lines, line),
  });
  return { ok: true };
}

export function replaceCartAndAddLine(
  target: CartStoreTarget,
  line: CartLineInput,
): void {
  cartInitialized = true;
  emitCart({
    buildingSlug: target.buildingSlug,
    buildingName: target.buildingName,
    storeId: target.storeId,
    storeName: target.storeName,
    storeWhatsapp: target.storeWhatsapp ?? null,
    deliveryFee: target.deliveryFee,
    lines: mergeLine([], line),
  });
}

export function updateCartLineQuantity(key: string, quantity: number): void {
  const active = ensureLoadedFromStorage();
  if (quantity <= 0) {
    removeCartLine(key);
    return;
  }
  const nextLines = active.lines.map((line) =>
    line.key === key ? { ...line, quantity: Math.min(99, quantity) } : line,
  );
  emitCart({ ...active, lines: nextLines });
}

export function updateCartLineNotes(key: string, notes: string): void {
  const active = ensureLoadedFromStorage();
  const nextLines = active.lines.map((line) =>
    line.key === key ? { ...line, notes: notes.slice(0, 200) } : line,
  );
  emitCart({ ...active, lines: nextLines });
}

export function removeCartLine(key: string): void {
  const active = ensureLoadedFromStorage();
  const nextLines = active.lines.filter((line) => line.key !== key);
  if (nextLines.length === 0) {
    emitCart(EMPTY_CART);
    return;
  }
  emitCart({ ...active, lines: nextLines });
}

export function clearBuyerCart(): void {
  cartInitialized = true;
  emitCart(EMPTY_CART);
}

export function useBuyerCart(): BuyerCart {
  const cart = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    if (cartInitialized) return;
    cartInitialized = true;
    const saved = readSavedCart();
    if (saved.lines.length > 0) {
      currentCart = saved;
      for (const listener of listeners) {
        listener();
      }
    }
  }, []);

  return cart;
}
