const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number): string {
  return idrFormatter.format(amount);
}

export function formatDistanceMeters(meters: number): string {
  const rounded = Math.round(meters);
  if (rounded < 1000) {
    return `${rounded} m`;
  }
  const km = (Math.round(rounded / 100) / 10).toFixed(1).replace(".", ",");
  return `${km} km`;
}
