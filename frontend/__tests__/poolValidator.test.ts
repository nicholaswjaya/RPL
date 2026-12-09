import { describe, expect, it } from "vitest";
import {
  computeRemainingSinglePool,
  formatWhatsAppSummary,
  hasDuplicatePersonName,
  initializeSinglePool,
  restoreItemsToPool,
  validateAllocationPool,
} from "@/models";

describe("allocation.model - Aturan Bisnis Pelacakan Sisa Porsi & Validasi Keterbagian", () => {
  it("mendeteksi nama anggota duplikat tanpa membedakan kapitalisasi atau spasi", () => {
    expect(hasDuplicatePersonName(" bUdI ", ["Budi"])).toBe(true);
    expect(hasDuplicatePersonName("Ani", ["Budi"])).toBe(false);
  });

  it("menginisialisasi dan menghitung sisa pool porsi secara konsisten dari daftar anggota tersimpan", () => {
    const items = [
      { name: "Ayam Bakar", qty: 3, isSharing: false },
      { name: "Pizza Meat", qty: 1, isSharing: true },
      { name: "Es Jeruk", qty: 2, isSharing: false },
    ];

    const initialPool = initializeSinglePool(items);
    expect(initialPool[0]).toBe(3);
    expect(initialPool[1]).toBeUndefined();
    expect(initialPool[2]).toBe(2);

    const remainingAfterBudi = computeRemainingSinglePool(items, [
      {
        assignedItems: [
          { itemIndex: 0, qty: 2 },
          { itemIndex: 2, qty: 1 },
        ],
      },
    ]);
    expect(remainingAfterBudi[0]).toBe(1);
    expect(remainingAfterBudi[2]).toBe(1);
  });

  it("mendeteksi sisa menu personal yang belum teralokasi dan melaporkan namanya", () => {
    const items = [
      { name: "Nasi Goreng", qty: 2, isSharing: false },
      { name: "Es Teh", qty: 2, isSharing: false },
    ];
    const validation = validateAllocationPool(items, { 0: 1, 1: 0 }, {});

    expect(validation.isFullyAllocated).toBe(false);
    expect(validation.unassignedSingleCount).toBe(1);
    expect(validation.unassignedItems).toEqual([
      { name: "Nasi Goreng", remainingQty: 1 },
    ]);
  });

  it("mendeteksi menu sharing yang belum dipilih oleh siapapun (0 eaters)", () => {
    const items = [
      { name: "Ayam Goreng", qty: 1, isSharing: false },
      { name: "Pizza Large", qty: 1, isSharing: true },
    ];
    const validation = validateAllocationPool(items, { 0: 0 }, { 1: 0 });

    expect(validation.isFullyAllocated).toBe(false);
    expect(validation.unassignedSharingIndices).toContain(1);
  });

  it("menyatakan keterbagian 100% tervalidasi saat semua porsi habis terbagi", () => {
    const items = [
      { name: "Burger", qty: 2, isSharing: false },
      { name: "Kentang Sharing", qty: 1, isSharing: true },
    ];
    const validation = validateAllocationPool(items, { 0: 0 }, { 1: 2 });

    expect(validation.isFullyAllocated).toBe(true);
    expect(validation.unassignedSingleCount).toBe(0);
    expect(validation.unassignedItems).toHaveLength(0);
    expect(validation.unassignedSharingIndices).toHaveLength(0);
  });

  it("mengembalikan kuantitas item ke pool saat anggota dihapus dari sesi", () => {
    const restoredPool = restoreItemsToPool(
      { 0: 1, 1: 0 },
      [
        { itemIndex: 0, qty: 1 },
        { itemIndex: 1, qty: 2 },
      ]
    );

    expect(restoredPool[0]).toBe(2);
    expect(restoredPool[1]).toBe(2);
  });

  it("membuat format teks ringkasan WhatsApp untuk menu personal dan sharing", () => {
    const message = formatWhatsAppSummary(
      [
        {
          name: "Budi",
          totalWithTax: 27000,
          assignedItems: [
            { name: "Es Teh", qty: 1, price: 2000 },
            { name: "Nasi Goreng", qty: 1, price: 10000 },
          ],
          sharingItemsNames: [{ name: "Pizza", eaters: 3, cost: 15000 }],
        },
      ],
      27000
    );

    expect(message).toContain("*Rincian Pembagian Tagihan (BagiDeh)*");
    expect(message).toContain("*Budi*");
    expect(message).toContain("Es Teh (1x): Rp 2.000");
    expect(message).toContain("Nasi Goreng (1x): Rp 10.000");
    expect(message).toContain("Pizza (Sharing 1/3): Rp 15.000");
    expect(message).toContain("*Total Budi*: Rp 27.000");
    expect(message).toContain("*Total Keseluruhan Bill*: Rp 27.000");
  });
});
