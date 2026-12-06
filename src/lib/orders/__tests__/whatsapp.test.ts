import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildWhatsAppAppUrl,
  buildWhatsAppOrderMessage,
  isMobileUserAgent,
  openWhatsAppOrder,
  toWhatsAppAppUrl,
} from "@/lib/orders/whatsapp";

function createFakeDom(initialUa: string) {
  const docListeners = new Map<string, Set<() => void>>();
  const winListeners = new Map<string, Set<() => void>>();
  let visibilityState: "visible" | "hidden" = "visible";

  const fakeDocument = {
    get visibilityState() {
      return visibilityState;
    },
    addEventListener: vi.fn((event: string, fn: () => void) => {
      const set = docListeners.get(event) ?? new Set();
      set.add(fn);
      docListeners.set(event, set);
    }),
    removeEventListener: vi.fn((event: string, fn: () => void) => {
      docListeners.get(event)?.delete(fn);
    }),
  };

  let hrefValue = "";
  const openMock = vi.fn(() => ({}) as Window);
  const assignMock = vi.fn();

  const fakeWindow = {
    open: openMock,
    location: {
      get href() {
        return hrefValue;
      },
      set href(next: string) {
        hrefValue = next;
      },
      assign: assignMock,
    },
    addEventListener: vi.fn((event: string, fn: () => void) => {
      const set = winListeners.get(event) ?? new Set();
      set.add(fn);
      winListeners.set(event, set);
    }),
    removeEventListener: vi.fn((event: string, fn: () => void) => {
      winListeners.get(event)?.delete(fn);
    }),
  };

  vi.stubGlobal("navigator", { userAgent: initialUa });
  vi.stubGlobal("document", fakeDocument);
  vi.stubGlobal("window", fakeWindow);

  return {
    fakeWindow,
    openMock,
    assignMock,
    setHiddenAndDispatch() {
      visibilityState = "hidden";
      docListeners.get("visibilitychange")?.forEach((fn) => fn());
    },
    getHref: () => hrefValue,
  };
}

describe("WhatsApp template & deep-link helpers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("builds WhatsApp message without Referensi pesanan", () => {
    const msg = buildWhatsAppOrderMessage({
      orderCode: "JRK-261207-ABCD",
      storeName: "TRYAKI",
      buildingName: "The Suite Apartment",
      buyerName: "Widodo Merah",
      deliveryPoint: "Lt.10 kamar 1020",
      notes: null,
      deliveryFee: 5000,
      total: 35000,
      appUrl: "https://www.pesancepat.com",
      lines: [
        {
          productName: "Mie Indomie Goreng",
          quantity: 1,
          lineSubtotal: 12000,
          notes: null,
        },
      ],
    });

    expect(msg).toContain("Halo *TRYAKI*");
    expect(msg).toContain("*Saya pesan:*");
    expect(msg).toContain("*Dibayar* Bayar di Tempat");
    expect(msg).toContain("*Untuk dikirim ke:*");
    expect(msg).toContain("Gedung: The Suite Apartment");
    expect(msg).toContain("ID pesan: JRK-261207-ABCD");
    expect(msg).toContain("Tautan Pesanan: https://www.pesancepat.com/seller/orders");
    expect(msg).not.toContain("Referensi pesanan");
  });

  it("formats whatsapp://send deep-links cleanly", () => {
    const appUrl = buildWhatsAppAppUrl("62812-3456-7890", "Halo Kak");
    expect(appUrl).toBe("whatsapp://send?phone=6281234567890&text=Halo%20Kak");

    expect(
      toWhatsAppAppUrl("https://wa.me/6281234567890?text=Halo%20Kak"),
    ).toBe("whatsapp://send?phone=6281234567890&text=Halo%20Kak");
    expect(toWhatsAppAppUrl("https://example.com/chat")).toBeUndefined();
  });

  it("detects mobile vs desktop user agents", () => {
    expect(
      isMobileUserAgent(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36",
      ),
    ).toBe(true);
    expect(
      isMobileUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
      ),
    ).toBe(true);
    expect(
      isMobileUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0",
      ),
    ).toBe(false);
  });

  it("opens native whatsapp://send on mobile without wa.me tab and cancels fallback when page hides", () => {
    vi.useFakeTimers();
    const dom = createFakeDom(
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36",
    );
    const waUrl = "https://wa.me/6281266661111?text=Halo%20Test";

    openWhatsAppOrder(waUrl, { fallbackDelayMs: 1200 });

    expect(dom.getHref()).toBe("whatsapp://send?phone=6281266661111&text=Halo%20Test");
    expect(dom.openMock).not.toHaveBeenCalled();

    dom.setHiddenAndDispatch();
    vi.advanceTimersByTime(1500);
    expect(dom.openMock).not.toHaveBeenCalled();
  });

  it("falls back to wa.me on mobile if page remains visible after delay", () => {
    vi.useFakeTimers();
    const dom = createFakeDom(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
    );
    const waUrl = "https://wa.me/6281266661111?text=Halo%20Fallback";

    openWhatsAppOrder(waUrl, { fallbackDelayMs: 1000 });

    expect(dom.getHref()).toBe(
      "whatsapp://send?phone=6281266661111&text=Halo%20Fallback",
    );
    vi.advanceTimersByTime(1000);
    expect(dom.openMock).toHaveBeenCalledWith(
      waUrl,
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("uses window.open with wa.me URL directly on desktop", () => {
    const dom = createFakeDom(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0",
    );
    const waUrl = "https://wa.me/6281266661111?text=Desktop";

    openWhatsAppOrder(waUrl);

    expect(dom.getHref()).toBe("");
    expect(dom.openMock).toHaveBeenCalledWith(
      waUrl,
      "_blank",
      "noopener,noreferrer",
    );
  });
});
