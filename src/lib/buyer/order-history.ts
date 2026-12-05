"use client";

import { useEffect, useSyncExternalStore } from "react";

export interface BuyerOrderHistoryItem {
  orderCode: string;
  trackingToken: string;
  storeName: string;
  buildingName: string;
  total: number;
  createdAt: string;
}

const STORAGE_KEY = "jarak_buyer_orders_v1";
const EMPTY_HISTORY: BuyerOrderHistoryItem[] = [];

let currentHistory: BuyerOrderHistoryItem[] = EMPTY_HISTORY;
let historyInitialized = false;
const listeners = new Set<() => void>();

function emitHistory(next: BuyerOrderHistoryItem[]) {
  currentHistory = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  for (const listener of listeners) {
    listener();
  }
}

function readSavedHistory(): BuyerOrderHistoryItem[] {
  if (typeof window === "undefined") return EMPTY_HISTORY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_HISTORY;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY_HISTORY;
    return parsed
      .filter(
        (entry): entry is BuyerOrderHistoryItem =>
          Boolean(entry) &&
          typeof entry.orderCode === "string" &&
          typeof entry.trackingToken === "string" &&
          typeof entry.storeName === "string" &&
          typeof entry.buildingName === "string" &&
          typeof entry.total === "number" &&
          typeof entry.createdAt === "string",
      )
      .slice(0, 10);
  } catch {
    return EMPTY_HISTORY;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): BuyerOrderHistoryItem[] {
  return currentHistory;
}

function getServerSnapshot(): BuyerOrderHistoryItem[] {
  return EMPTY_HISTORY;
}

export function saveBuyerOrderHistory(entry: BuyerOrderHistoryItem): void {
  if (!historyInitialized && typeof window !== "undefined") {
    historyInitialized = true;
    currentHistory = readSavedHistory();
  }
  const deduped = currentHistory.filter(
    (item) => item.trackingToken !== entry.trackingToken,
  );
  emitHistory([entry, ...deduped].slice(0, 10));
}

export function useBuyerOrderHistory(): BuyerOrderHistoryItem[] {
  const history = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    if (historyInitialized) return;
    historyInitialized = true;
    const saved = readSavedHistory();
    if (saved.length > 0) {
      currentHistory = saved;
      for (const listener of listeners) {
        listener();
      }
    }
  }, []);

  return history;
}
