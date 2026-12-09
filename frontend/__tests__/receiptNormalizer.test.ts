import { describe, expect, it } from "vitest";
import { normalizeReceiptData, validateScannedReceipt } from "@/models";

describe("receipt.model - Aturan Bisnis Normalisasi Data Hasil Scan AI Struk", () => {
  it("menormalisasi data struk valid yang diekstrak dari AI Vision", () => {
    const normalized = normalizeReceiptData({
      items: [
        { name: "Ayam Penyet", price: 28000, qty: 2 },
        { name: "Es Jeruk", price: 7000, qty: 1 },
      ],
      tax: 6300,
      service: 2000,
      discount: 5000,
    });

    expect(normalized.items).toHaveLength(2);
    expect(normalized.items[0]).toEqual({
      name: "Ayam Penyet",
      price: 28000,
      qty: 2,
      isSharing: false,
    });
    expect(normalized.taxAmount).toBe(6300);
    expect(normalized.taxRate).toBe(10);
    expect(normalized.service).toBe(2000);
    expect(normalized.discount).toBe(5000);
  });

  it("menghitung taxRate otomatis jika hanya taxAmount diberikan dan sebaliknya", () => {
    const fromTaxAmount = normalizeReceiptData({
      items: [{ name: "Steak Wagyu", price: 200000, qty: 1 }],
      tax: 22000,
    });
    expect(fromTaxAmount.taxRate).toBe(11);
    expect(fromTaxAmount.taxAmount).toBe(22000);

    const fromTaxRate = normalizeReceiptData({
      items: [{ name: "Kopi Latte", price: 40000, qty: 2 }],
      taxRate: 10,
    });
    expect(fromTaxRate.taxRate).toBe(10);
    expect(fromTaxRate.taxAmount).toBe(8000);
  });

  it("memberikan fallback nama default jika item tidak memiliki nama", () => {
    const normalized = normalizeReceiptData({
      items: [
        { name: "", price: 15000, qty: 1 },
        { name: "   ", price: 20000, qty: 1 },
      ],
    });

    expect(normalized.items[0].name).toBe("Item Struk 1");
    expect(normalized.items[1].name).toBe("Item Struk 2");
  });

  it("mem-parsing format angka Rupiah Indonesia (Rp 35.000, 1.250.000) secara akurat", () => {
    const normalized = normalizeReceiptData({
      items: [
        { name: "Sate Ayam", price: "Rp 35.000,-", qty: "2" },
        { name: "Paket Keluarga", price: "1.250.000", qty: 1 },
        { name: "Nasi Putih", price: -5000, qty: 0 },
      ],
      tax: "132.000",
      service: "Rp 15.000",
      discount: "25,000",
    });

    expect(normalized.items[0].price).toBe(35000);
    expect(normalized.items[0].qty).toBe(2);
    expect(normalized.items[1].price).toBe(1250000);
    expect(normalized.items[2].price).toBe(0);
    expect(normalized.items[2].qty).toBe(1);
    expect(normalized.taxAmount).toBe(132000);
    expect(normalized.service).toBe(15000);
    expect(normalized.discount).toBe(25000);
  });

  it("mengisi nilai default jika pajak, service, atau diskon tidak terdeteksi", () => {
    const normalized = normalizeReceiptData({
      items: [{ name: "Bakso", price: 20000, qty: 1 }],
    });

    expect(normalized.service).toBe(0);
    expect(normalized.discount).toBe(0);
    expect(normalized.taxRate).toBe(10);
    expect(normalized.taxAmount).toBe(2000);
  });

  it("menangani payload kosong / null tanpa error sistem", () => {
    const normalizedNull = normalizeReceiptData(null);
    expect(normalizedNull.items).toHaveLength(1);
    expect(normalizedNull.items[0].name).toBe("");
    expect(normalizedNull.taxRate).toBe(10);
  });

  it("menolak hasil scan yang mengandung harga atau kuantitas tidak valid", () => {
    const zeroPrice = normalizeReceiptData({
      items: [{ name: "Menu", price: 0, qty: 1 }],
    });
    const infiniteQuantity = normalizeReceiptData({
      items: [{ name: "Menu", price: 10000, qty: Infinity }],
    });
    const validReceipt = normalizeReceiptData({
      items: [{ name: "Menu", price: 10000, qty: 1 }],
    });

    expect(validateScannedReceipt(zeroPrice)).toContain("tidak valid");
    expect(validateScannedReceipt(infiniteQuantity)).toContain("tidak valid");
    expect(validateScannedReceipt(validReceipt)).toBeNull();
  });

  it("memperlakukan pajak null sebagai tidak tersedia, bukan nol", () => {
    const nullTax = normalizeReceiptData({
      items: [{ name: "Kopi", price: 20000, qty: 1 }],
      tax: null,
    });
    const explicitZeroTax = normalizeReceiptData({
      items: [{ name: "Kopi", price: 20000, qty: 1 }],
      tax: 0,
    });

    expect(nullTax.taxRate).toBe(10);
    expect(nullTax.taxAmount).toBe(2000);
    expect(explicitZeroTax.taxRate).toBe(0);
    expect(explicitZeroTax.taxAmount).toBe(0);
  });
});
