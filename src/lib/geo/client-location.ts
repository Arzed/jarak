"use client";

import { useEffect, useSyncExternalStore } from "react";

export type LocationSource = "gps" | "demo";

export interface BuyerLocation {
  latitude: number;
  longitude: number;
  source: LocationSource;
}

export type BuyerLocationState =
  | { status: "idle"; location: null }
  | { status: "checking"; location: BuyerLocation | null }
  | { status: "ready"; location: BuyerLocation }
  | {
      status: "denied" | "unavailable";
      location: null;
      message: string;
    };

const STORAGE_KEY = "jarak_buyer_location";
const SERVER_SNAPSHOT: BuyerLocationState = { status: "idle", location: null };

let currentState: BuyerLocationState = SERVER_SNAPSHOT;
let hasInitialized = false;
let activeRequestId = 0;
const listeners = new Set<() => void>();

function emitState(next: BuyerLocationState) {
  currentState = next;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): BuyerLocationState {
  return currentState;
}

function getServerSnapshot(): BuyerLocationState {
  return SERVER_SNAPSHOT;
}

export function readSavedBuyerLocation(
  demoEnabled: boolean,
): BuyerLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BuyerLocation>;
    if (
      typeof parsed.latitude !== "number" ||
      typeof parsed.longitude !== "number" ||
      !Number.isFinite(parsed.latitude) ||
      !Number.isFinite(parsed.longitude)
    ) {
      return null;
    }
    if (parsed.source === "demo") {
      return demoEnabled
        ? {
            latitude: parsed.latitude,
            longitude: parsed.longitude,
            source: "demo",
          }
        : null;
    }
    if (parsed.source === "gps") {
      return {
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        source: "gps",
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveBuyerLocation(location: BuyerLocation) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(location));
  } catch {
    // Ignore storage quota errors
  }
}

function clearSavedBuyerLocation() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function requestBrowserCoordinates(): Promise<
  | { ok: true; location: BuyerLocation }
  | { ok: false; status: "denied" | "unavailable"; message: string }
> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve({
      ok: false,
      status: "unavailable",
      message: "Browser tidak mendukung akses lokasi GPS.",
    });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          ok: true,
          location: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            source: "gps",
          },
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          resolve({
            ok: false,
            status: "denied",
            message:
              "Izin lokasi ditolak. Anda tetap dapat melihat daftar Store dan katalog Product dalam mode baca.",
          });
          return;
        }
        resolve({
          ok: false,
          status: "unavailable",
          message:
            "Lokasi GPS belum tersedia. Pastikan GPS perangkat aktif lalu periksa ulang lokasi.",
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 15000,
      },
    );
  });
}

export async function refreshBuyerGpsLocation(): Promise<void> {
  hasInitialized = true;
  const requestId = ++activeRequestId;
  clearSavedBuyerLocation();
  emitState({ status: "checking", location: null });

  const result = await requestBrowserCoordinates();
  if (requestId !== activeRequestId) {
    return;
  }
  if (result.ok) {
    saveBuyerLocation(result.location);
    emitState({ status: "ready", location: result.location });
    return;
  }

  emitState({
    status: result.status,
    location: null,
    message: result.message,
  });
}

export function simulateBuyerDemoLocation(
  latitude: number,
  longitude: number,
): void {
  hasInitialized = true;
  activeRequestId += 1;
  const demoLocation: BuyerLocation = {
    latitude,
    longitude,
    source: "demo",
  };
  saveBuyerLocation(demoLocation);
  emitState({ status: "ready", location: demoLocation });
}

export function useBuyerLocation({
  demoEnabled,
  autoRequest = true,
}: {
  demoEnabled: boolean;
  autoRequest?: boolean;
}) {
  const state = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    if (hasInitialized) return;
    hasInitialized = true;

    const saved = readSavedBuyerLocation(demoEnabled);
    if (saved) {
      emitState({ status: "ready", location: saved });
      return;
    }

    if (!autoRequest) return;

    void refreshBuyerGpsLocation();
  }, [autoRequest, demoEnabled]);

  return {
    state,
    refreshGps: refreshBuyerGpsLocation,
    simulateLocation: simulateBuyerDemoLocation,
    resetDemoLocation: refreshBuyerGpsLocation,
  };
}
