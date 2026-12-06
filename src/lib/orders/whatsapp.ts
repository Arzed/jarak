import { formatRupiah } from "@/lib/format";

export const DEFAULT_PUBLIC_APP_URL = "https://www.pesancepat.com";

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
    const label = line.variantName
      ? `${line.productName} (${line.variantName})`
      : line.productName;
    const base = `${index + 1}. ${label} x${line.quantity} — ${formatRupiah(line.lineSubtotal)}`;
    return line.notes ? `${base}\n   Catatan: ${line.notes}` : base;
  });

  const deliveryFeeLabel =
    input.deliveryFee === 0 ? "Gratis" : formatRupiah(input.deliveryFee);
  const appUrl = resolvePublicAppUrl(input.appUrl);

  const deliveryLines: string[] = [
    "*Untuk dikirim ke:*",
    `Nama: ${input.buyerName}`,
    `Building: ${input.buildingName}`,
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
    "*Dibayar* COD",
    "",
    ...deliveryLines,
    "",
    `Referensi pesanan: ${appUrl}`,
    "",
    `ID pesan: ${input.orderCode}`,
    `Link Pesanan: ${appUrl}/seller/orders`,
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
