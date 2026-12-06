import { formatRupiah } from "@/lib/format";

export const DEFAULT_PUBLIC_APP_URL = "https://www.pesancepat.com";

export interface WhatsAppOrderLine {
  productName: string;
  quantity: number;
  lineSubtotal: number;
  notes: string | null;
}

export interface WhatsAppOrderTemplateInput {
  orderCode: string;
  storeName: string;
  buildingName: string;
  buyerName: string;
  deliveryPoint: string;
  notes: string | null;
  deliveryFee: number;
  total: number;
  appUrl?: string;
  lines: WhatsAppOrderLine[];
}

export function resolvePublicAppUrl(explicitOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const candidate =
    configured || explicitOrigin?.trim() || DEFAULT_PUBLIC_APP_URL;
  return candidate.replace(/\/+$/, "");
}

export function generateOrderCode(now: Date = new Date()): string {
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const bytes = new Uint8Array(2);
  globalThis.crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return `JRK-${yy}${mm}${dd}-${suffix}`;
}

export function buildWhatsAppOrderMessage(
  input: WhatsAppOrderTemplateInput,
): string {
  const productLines = input.lines.map((line, index) => {
    const base = `${index + 1}. ${line.productName} x${line.quantity} — ${formatRupiah(line.lineSubtotal)}`;
    return line.notes ? `${base}\n   Catatan: ${line.notes}` : base;
  });

  const deliveryFeeLabel =
    input.deliveryFee === 0 ? "Gratis" : formatRupiah(input.deliveryFee);
  const appUrl = resolvePublicAppUrl(input.appUrl);

  const deliveryLines: string[] = [
    "*Untuk dikirim ke:*",
    `Nama: ${input.buyerName}`,
    `Gedung: ${input.buildingName}`,
    `Titik kirim: ${input.deliveryPoint}`,
  ];
  if (input.notes) {
    deliveryLines.push(`Catatan: ${input.notes}`);
  }

  const sections: string[] = [
    `Halo *${input.storeName}*`,
    "",
    "*Saya pesan:*",
    ...productLines,
    "",
    `Total: ${formatRupiah(input.total)} (Ongkir: ${deliveryFeeLabel})`,
    "",
    "*Dibayar* Bayar di Tempat",
    "",
    ...deliveryLines,
    "",
    `ID pesan: ${input.orderCode}`,
    `Tautan Pesanan: ${appUrl}/seller/orders`,
  ];

  return sections.join("\n");
}

export function buildWhatsAppOrderUrl(
  sellerWhatsapp: string,
  message: string,
): string {
  const digits = sellerWhatsapp.replace(/\D+/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppAppUrl(
  sellerWhatsapp: string,
  message: string,
): string {
  const digits = sellerWhatsapp.replace(/\D+/g, "");
  return `whatsapp://send?phone=${digits}&text=${encodeURIComponent(message)}`;
}

export function toWhatsAppAppUrl(whatsappUrl: string): string | undefined {
  try {
    const parsed = new URL(whatsappUrl);
    if (parsed.hostname !== "wa.me") {
      return undefined;
    }
    const digits = parsed.pathname.replace(/\D+/g, "");
    if (!digits) {
      return undefined;
    }
    const text = parsed.searchParams.get("text") ?? "";
    return `whatsapp://send?phone=${digits}&text=${encodeURIComponent(text)}`;
  } catch {
    return undefined;
  }
}

export function isMobileUserAgent(userAgent?: string): boolean {
  const ua =
    userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : "");
  return /Android|iPhone|iPad|iPod/i.test(ua);
}

function openExternalWhatsAppFallback(whatsappUrl: string): void {
  const opened = window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  if (!opened) {
    window.location.assign(whatsappUrl);
  }
}

export function openWhatsAppOrder(
  whatsappUrl: string,
  options?: { appUrl?: string; fallbackDelayMs?: number },
): void {
  if (typeof window === "undefined") return;

  const appUrl = options?.appUrl ?? toWhatsAppAppUrl(whatsappUrl);
  if (isMobileUserAgent() && appUrl) {
    const delayMs = options?.fallbackDelayMs ?? 1500;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;

    const cleanup = () => {
      if (fallbackTimer !== undefined) {
        clearTimeout(fallbackTimer);
        fallbackTimer = undefined;
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", cleanup);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        cleanup();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", cleanup);

    fallbackTimer = setTimeout(() => {
      const stillVisible = document.visibilityState === "visible";
      cleanup();
      if (stillVisible) {
        openExternalWhatsAppFallback(whatsappUrl);
      }
    }, delayMs);

    window.location.href = appUrl;
    return;
  }

  openExternalWhatsAppFallback(whatsappUrl);
}
