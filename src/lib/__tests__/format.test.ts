import { describe, expect, it } from "vitest";
import {
  formatCurrency,
  formatCurrencyInput,
  formatCurrencyOrFree,
  formatRupiah,
  parseCurrencyInput,
} from "@/lib/format";

describe("Currency formatting & parsing utilities", () => {
  it("formats IDR amounts consistently and exports formatRupiah alias", () => {
    expect(formatRupiah).toBe(formatCurrency);
    expect(formatCurrency(0)).toMatch(/^Rp\s*0$/);
    expect(formatCurrency(18000)).toMatch(/^Rp\s*18\.000$/);
    expect(formatCurrency(1250000)).toMatch(/^Rp\s*1\.250\.000$/);
    expect(formatCurrency(Number.NaN)).toMatch(/^Rp\s*0$/);
    expect(formatCurrency(Number.POSITIVE_INFINITY)).toMatch(/^Rp\s*0$/);
  });

  it("returns Gratis label for 0 in formatCurrencyOrFree", () => {
    expect(formatCurrencyOrFree(0)).toBe("Gratis");
    expect(formatCurrencyOrFree(0, "Free")).toBe("Free");
    expect(formatCurrencyOrFree(5000)).toMatch(/^Rp\s*5\.000$/);
    expect(formatCurrencyOrFree(Number.NaN)).toBe("Gratis");
  });

  it("formats numeric inputs with Indonesian thousand separators", () => {
    expect(formatCurrencyInput(0)).toBe("0");
    expect(formatCurrencyInput(18000)).toBe("18.000");
    expect(formatCurrencyInput(1250000)).toBe("1.250.000");
    expect(formatCurrencyInput("00018000")).toBe("18.000");
    expect(formatCurrencyInput("Rp 25.000abc")).toBe("25.000");
    expect(formatCurrencyInput("0")).toBe("0");
    expect(formatCurrencyInput("")).toBe("");
    expect(formatCurrencyInput(Number.NaN)).toBe("");
  });

  it("parses formatted or plain currency strings safely", () => {
    expect(parseCurrencyInput("0")).toBe(0);
    expect(parseCurrencyInput("2000")).toBe(2000);
    expect(parseCurrencyInput("18.000")).toBe(18000);
    expect(parseCurrencyInput("1.250.000")).toBe(1250000);
    expect(parseCurrencyInput("")).toBeNaN();
    expect(parseCurrencyInput("   ")).toBeNaN();
    expect(parseCurrencyInput("-500")).toBeNaN();
    expect(parseCurrencyInput("18.000abc")).toBeNaN();
  });
});
