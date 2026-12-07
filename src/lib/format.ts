const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const integerFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});

export function formatCurrency(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return idrFormatter.format(safeAmount);
}

export const formatRupiah = formatCurrency;

export function formatCurrencyOrFree(
  amount: number,
  freeLabel = "Gratis",
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  if (safeAmount === 0) {
    return freeLabel;
  }
  return formatCurrency(safeAmount);
}

export function formatCurrencyInput(value: string | number): string {
  const digits =
    typeof value === "number"
      ? Number.isFinite(value)
        ? String(Math.max(0, Math.trunc(value)))
        : ""
      : value.replace(/\D/g, "");

  if (digits === "") {
    return "";
  }

  const normalized = digits.replace(/^0+(?=\d)/, "");
  const numericValue = Number(normalized);
  if (!Number.isSafeInteger(numericValue)) {
    return normalized;
  }
  return integerFormatter.format(numericValue);
}

export function parseCurrencyInput(value: string): number {
  const trimmed = value.trim();
  if (!trimmed || !/^[\d.\s]+$/.test(trimmed)) {
    return Number.NaN;
  }
  const digits = trimmed.replace(/[.\s]/g, "");
  if (!digits) {
    return Number.NaN;
  }
  const num = Number(digits);
  return Number.isSafeInteger(num) && num >= 0 ? num : Number.NaN;
}

export function formatDistanceMeters(meters: number): string {
  const rounded = Math.round(meters);
  if (rounded < 1000) {
    return `${rounded} m`;
  }
  const km = (Math.round(rounded / 100) / 10).toFixed(1).replace(".", ",");
  return `${km} km`;
}
