import { describe, expect, it } from "vitest";
import {
  allocateSharingCosts,
  calculatePersonSharingSubtotal,
  calculateSharingCostPerPerson,
  countEatersPerItem,
} from "@/models";

describe("sharing.model - Aturan Bisnis Pembagian Menu Sharing (Makanan Tengah)", () => {
  it("membagi biaya menu sharing secara merata berdasarkan jumlah orang yang makan", () => {
    expect(calculateSharingCostPerPerson(200000, 1, 4)).toBe(50000);
  });

  it("menghitung pembagian porsi jamak (qty > 1) dengan akurat", () => {
    expect(calculateSharingCostPerPerson(30000, 2, 3)).toBe(20000);
  });

  it("menangani kasus 0 orang yang makan tanpa menyebabkan Infinity atau NaN", () => {
    const costPerPerson = calculateSharingCostPerPerson(150000, 1, 0);
    expect(costPerPerson).toBe(0);
    expect(Number.isFinite(costPerPerson)).toBe(true);
  });

  it("menghitung jumlah eater aktif untuk setiap menu sharing dari daftar partisipan", () => {
    const eaters = countEatersPerItem([
      { sharingItems: [0, 1] },
      { sharingItems: [0] },
      { sharingItems: [1] },
      { sharingItems: [] },
    ]);

    expect(eaters[0]).toBe(2);
    expect(eaters[1]).toBe(2);
    expect(eaters[2]).toBeUndefined();
  });

  it("mengalkulasi akumulasi subtotal sharing seorang anggota yang ikut lebih dari 1 menu", () => {
    const itemsPool = [
      { name: "Pizza Meat Lovers", price: 120000, qty: 1 },
      { name: "Nachos Grande", price: 60000, qty: 1 },
      { name: "French Fries", price: 25000, qty: 1 },
    ];
    const eatersCounts = { 0: 3, 1: 2, 2: 1 };

    expect(calculatePersonSharingSubtotal([0, 1], itemsPool, eatersCounts)).toBe(70000);
  });

  it("menangani pembagian desimal ganjil (Rp 100.000 dibagi 3 orang)", () => {
    expect(calculateSharingCostPerPerson(100000, 1, 3)).toBeCloseTo(33333.33, 2);
  });

  it("mendistribusikan sisa rupiah agar alokasi sharing sama dengan harga item", () => {
    const costs = allocateSharingCosts(
      [{ name: "Pizza", price: 10000, qty: 1 }],
      [{ sharingItems: [0] }, { sharingItems: [0] }, { sharingItems: [0] }]
    );

    expect([costs[0][0], costs[1][0], costs[2][0]]).toEqual([3334, 3333, 3333]);
    expect(costs[0][0] + costs[1][0] + costs[2][0]).toBe(10000);
  });
});
