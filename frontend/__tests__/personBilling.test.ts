import { describe, expect, it } from "vitest";
import {
  calculateAllPeopleBills,
  calculateIndividualBill,
  calculateSingleItemsSubtotal,
  reconcilePersonBillTotals,
  verifyBillSumBalance,
} from "@/models";

describe("personBill.model - Aturan Bisnis Rincian Tagihan Bersih Per Individu", () => {
  it("menghitung subtotal menu personal (single) seorang anggota", () => {
    const assignedItems = [
      { itemIndex: 0, name: "Nasi Goreng Spesial", price: 35000, qty: 1 },
      { itemIndex: 1, name: "Es Teh Manis", price: 8000, qty: 2 },
    ];

    const subtotal = calculateSingleItemsSubtotal(assignedItems);
    expect(subtotal).toBe(51000);
  });

  it("menerapkan proporsi multiplier pajak & biaya layanan secara adil ke tagihan individu", () => {
    const { rawSubtotal, totalWithTax } = calculateIndividualBill(50000, 25000, 1.1);

    expect(rawSubtotal).toBe(75000);
    expect(totalWithTax).toBe(82500);
  });

  it("menghasilkan tagihan Rp 0 ketika diskon 100% (multiplier = 0)", () => {
    const { rawSubtotal, totalWithTax } = calculateIndividualBill(50000, 0, 0);
    expect(rawSubtotal).toBe(50000);
    expect(totalWithTax).toBe(0);
  });

  it("membulatkan tagihan akhir individu ke nominal rupiah bulat terdekat", () => {
    const { totalWithTax } = calculateIndividualBill(0, 33333.33, 1.1);
    expect(totalWithTax).toBe(36667);
  });

  it("mengalkulasi rincian lengkap untuk kelompok anggota (multi-person)", () => {
    const allItems = [
      { price: 30000, qty: 1, isSharing: false },
      { price: 10000, qty: 2, isSharing: false },
      { price: 90000, qty: 1, isSharing: true },
    ];

    const eatersCounts = { 2: 2 };
    const multiplier = 1.1;

    const people = [
      {
        name: "Budi",
        assignedItems: [{ itemIndex: 0, name: "Nasi Goreng", price: 30000, qty: 1 }],
        sharingItems: [2],
      },
      {
        name: "Ani",
        assignedItems: [{ itemIndex: 1, name: "Es Teh", price: 10000, qty: 2 }],
        sharingItems: [2],
      },
    ];

    const results = calculateAllPeopleBills(people, allItems, eatersCounts, multiplier);

    expect(results).toHaveLength(2);
    expect(results[0].name).toBe("Budi");
    expect(results[0].rawSubtotal).toBe(75000);
    expect(results[0].totalWithTax).toBe(82500);

    expect(results[1].name).toBe("Ani");
    expect(results[1].rawSubtotal).toBe(65000);
    expect(results[1].totalWithTax).toBe(71500);
  });

  it("memverifikasi keseimbangan total patungan terhadap grand total struk", () => {
    const calculatedBills = [
      { name: "Budi", singleSubtotal: 30000, sharingSubtotal: 45000, rawSubtotal: 75000, totalWithTax: 82500 },
      { name: "Ani", singleSubtotal: 20000, sharingSubtotal: 45000, rawSubtotal: 65000, totalWithTax: 71500 },
    ];

    const balance = verifyBillSumBalance(calculatedBills, 154000);
    expect(balance.sumOfBills).toBe(154000);
    expect(balance.difference).toBe(0);
    expect(balance.isBalanced).toBe(true);
  });

  it("mendistribusikan selisih pembulatan agar total anggota tepat sama dengan bill", () => {
    const bills = [0, 1, 2].map((index) => ({
      name: `Anggota ${index + 1}`,
      singleSubtotal: 0,
      sharingSubtotal: 10000 / 3,
      rawSubtotal: 10000 / 3,
      totalWithTax: 3333,
    }));

    const reconciled = reconcilePersonBillTotals(bills, 1, 10000);

    expect(reconciled.map((bill) => bill.totalWithTax)).toEqual([3334, 3333, 3333]);
    expect(reconciled.reduce((sum, bill) => sum + bill.totalWithTax, 0)).toBe(10000);
  });
});
