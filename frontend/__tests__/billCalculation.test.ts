import { describe, expect, it } from "vitest";
import {
  calculateBillTotals,
  formatRupiah,
  resolveBillSummary,
  sanitizeCurrency,
  sanitizePercentage,
  validateManualBillItems,
} from "@/models";

describe("bill.model - Aturan Bisnis Kalkulasi Tagihan & Pajak", () => {
  it("menghitung subtotal secara akurat dari daftar item dan kuantitas", () => {
    const items = [
      { price: 25000, qty: 2 },
      { price: 15000, qty: 3 },
      { price: 5000, qty: 1 },
    ];
    const result = calculateBillTotals(items, 0, 0, 0);

    expect(result.subtotal).toBe(100000);
    expect(result.taxAmount).toBe(0);
    expect(result.grandTotal).toBe(100000);
    expect(result.multiplier).toBe(1);
  });

  it("menghitung nominal pajak (taxAmount) berdasarkan persentase taxRate", () => {
    const items = [{ price: 50000, qty: 2 }];
    const result10 = calculateBillTotals(items, 10, 0, 0);
    expect(result10.taxAmount).toBe(10000);
    expect(result10.grandTotal).toBe(110000);

    const result11 = calculateBillTotals(items, 11, 0, 0);
    expect(result11.taxAmount).toBe(11000);
    expect(result11.grandTotal).toBe(111000);
  });

  it("mengalkulasi total akhir dengan biaya layanan (service) dan potongan diskon", () => {
    const items = [{ price: 100000, qty: 1 }];
    const result = calculateBillTotals(items, 10, 5000, 15000);

    expect(result.subtotal).toBe(100000);
    expect(result.taxAmount).toBe(10000);
    expect(result.grandTotal).toBe(100000);
    expect(result.multiplier).toBe(1);
  });

  it("menghitung effective multiplier proporsional (GrandTotal / Subtotal)", () => {
    const items = [{ price: 200000, qty: 1 }];
    const result = calculateBillTotals(items, 10, 10000, 0);

    expect(result.grandTotal).toBe(230000);
    expect(result.multiplier).toBeCloseTo(1.15, 4);
  });

  it("mencegah grand total bernilai negatif saat diskon melebihi tagihan", () => {
    const items = [{ price: 20000, qty: 1 }];
    const result = calculateBillTotals(items, 10, 0, 50000);

    expect(result.grandTotal).toBe(0);
    expect(result.multiplier).toBe(0);
  });

  it("membersihkan dan membatasi input persentase, nominal uang, serta format Rupiah", () => {
    expect(sanitizePercentage(-5)).toBe(0);
    expect(sanitizePercentage(150)).toBe(100);
    expect(sanitizePercentage(10)).toBe(10);
    expect(sanitizePercentage(NaN)).toBe(0);
    expect(sanitizePercentage(Infinity)).toBe(0);

    expect(sanitizeCurrency(-1000)).toBe(0);
    expect(sanitizeCurrency(1500.8)).toBe(1501);
    expect(sanitizeCurrency(NaN)).toBe(0);
    expect(sanitizeCurrency(Infinity)).toBe(0);

    expect(formatRupiah(25000)).toBe("Rp 25.000");
  });

  it("mengabaikan harga atau kuantitas Infinity agar grand total tetap terbatas", () => {
    const result = calculateBillTotals(
      [
        { price: Infinity, qty: 1 },
        { price: 10000, qty: Infinity },
      ],
      10,
      Infinity,
      Infinity
    );

    expect(result.subtotal).toBe(0);
    expect(result.taxAmount).toBe(0);
    expect(result.grandTotal).toBe(0);
    expect(Number.isFinite(result.grandTotal)).toBe(true);
  });

  it("menangani keranjang kosong tanpa pembagian dengan nol", () => {
    const result = calculateBillTotals([], 10, 0, 0);

    expect(result.subtotal).toBe(0);
    expect(result.taxAmount).toBe(0);
    expect(result.grandTotal).toBe(0);
    expect(result.multiplier).toBe(1);
  });

  it("memvalidasi daftar menu input manual dan menghitung ringkasan BillData", () => {
    expect(
      validateManualBillItems([{ name: "  ", price: 10000, qty: 1, isSharing: false }])
    ).toContain("nama");
    expect(
      validateManualBillItems([{ name: "Teh", price: 0, qty: 1, isSharing: false }])
    ).toContain("Harga");
    expect(
      validateManualBillItems([{ name: "Teh", price: 5000, qty: 0, isSharing: false }])
    ).toContain("Qty");
    expect(
      validateManualBillItems([{ name: "Teh", price: 5000, qty: 2, isSharing: false }])
    ).toBeNull();

    const summary = resolveBillSummary({
      items: [{ name: "Nasi", price: 50000, qty: 2, isSharing: false }],
      taxRate: 10,
      taxAmount: 10000,
      service: 5000,
      discount: 0,
    });
    expect(summary.grandTotal).toBe(115000);
    expect(summary.multiplier).toBeCloseTo(1.15, 4);
  });
});
