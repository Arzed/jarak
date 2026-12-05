export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string): string {
  const digits = phone.trim().replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

export function classifyIdentifier(identifier: string): {
  type: "email" | "phone";
  value: string;
} {
  const trimmed = identifier.trim();
  if (trimmed.includes("@")) {
    return { type: "email", value: normalizeEmail(trimmed) };
  }
  return { type: "phone", value: normalizePhone(trimmed) };
}
