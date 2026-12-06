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
  buyerName: string;
  deliveryPoint: string;
  notes: string | null;
  deliveryFee: number;
  total: number;
  lines: WhatsAppOrderLine[];
}

export function generateOrderCode(now: Date = new Date()): string {
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const suffix = randomBytes(2).toString("hex").toUpperCase();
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

  const sections: string[] = [
    `Halo ${input.storeName}, saya pesan:`,
    ...productLines,
    "",
    `Total: ${formatRupiah(input.total)} (Ongkir: ${deliveryFeeLabel})`,
    `Atas nama: ${input.buyerName}`,
    `untuk dikirim ke: ${input.deliveryPoint}`,
  ];

  if (input.notes) {
    sections.push(`Catatan: ${input.notes}`);
  }

  sections.push(`Referensi pesanan: ${input.orderCode}`);
  return sections.join("\n");
}

export function buildWhatsAppOrderUrl(
  sellerWhatsapp: string,
  message: string,
): string {
  const digits = sellerWhatsapp.replace(/\D+/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
