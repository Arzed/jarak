import { randomBytes } from "node:crypto";
import { formatRupiah } from "@/lib/format";

export interface WhatsAppOrderLine {
  productName: string;
  variantName: string | null;
  quantity: number;
  lineSubtotal: number;
  notes: string | null;
}

export interface WhatsAppOrderTemplateInput {
  orderCode: string;
  storeName: string;
  buildingName: string;
  buyerName: string;
  buyerWhatsapp: string;
  deliveryPoint: string;
  notes: string | null;
  subtotal: number;
  deliveryFee: number;
  total: number;
  trackingUrl: string;
  lines: WhatsAppOrderLine[];
}

export function generateOrderCode(now: Date = new Date()): string {
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const suffix = randomBytes(2).toString("hex").toUpperCase();
  return `JRK-${yy}${mm}${dd}-${suffix}`;
}

export function generateTrackingToken(): string {
  return randomBytes(24).toString("base64url");
}

export function buildOrderTrackingUrl(
  trackingToken: string,
  origin?: string,
): string {
  const rawBase =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    origin?.trim() ||
    "http://localhost:3000";
  const base = rawBase.replace(/\/+$/, "");
  return `${base}/track/${encodeURIComponent(trackingToken)}`;
}

export function buildWhatsAppOrderMessage(
  input: WhatsAppOrderTemplateInput,
): string {
  const productLines = input.lines.map((line, index) => {
    const label = line.variantName
      ? `${line.productName} (${line.variantName})`
      : line.productName;
    const base = `${index + 1}. ${label} x${line.quantity} — ${formatRupiah(line.lineSubtotal)}`;
    return line.notes ? `${base}\n   Catatan: ${line.notes}` : base;
  });

  const sections: string[] = [
    `Halo *${input.storeName}*, saya ingin membuat *Order* baru melalui jarak.id`,
    `Kode Order: *${input.orderCode}*`,
    `Building: ${input.buildingName}`,
    `Delivery Point: *${input.deliveryPoint}*`,
    `Nama Buyer: ${input.buyerName}`,
    `WhatsApp Buyer: ${input.buyerWhatsapp}`,
    "",
    "*Rincian Product:*",
    ...productLines,
    "",
    `Subtotal: ${formatRupiah(input.subtotal)}`,
    `Delivery Fee: ${input.deliveryFee === 0 ? "Gratis" : formatRupiah(input.deliveryFee)}`,
    `Total: *${formatRupiah(input.total)}* (Unpaid — bayar langsung ke Store)`,
  ];

  if (input.notes) {
    sections.push("", `Catatan Order: ${input.notes}`);
  }

  sections.push("", `Pantau status Order: ${input.trackingUrl}`);
  return sections.join("\n");
}

export function buildWhatsAppOrderUrl(
  sellerWhatsapp: string,
  message: string,
): string {
  const digits = sellerWhatsapp.replace(/\D+/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildBuyerWhatsAppContactUrl(
  buyerWhatsapp: string,
  orderCode: string,
  storeName: string,
): string {
  const digits = buyerWhatsapp.replace(/\D+/g, "");
  const message = `Halo, ini ${storeName} terkait Order ${orderCode} di jarak.id.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
