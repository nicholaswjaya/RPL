"use client";

import React from "react";
import { MenuItem, UnassignedSummary } from "@/models";

interface AllocationStatusBannerProps {
  items: readonly MenuItem[];
  validation: UnassignedSummary;
}

export default function AllocationStatusBanner({
  items,
  validation,
}: AllocationStatusBannerProps) {
  return (
    <div
      className={`p-4 rounded-xl border flex items-center justify-between gap-3 transition ${
        validation.isFullyAllocated
          ? "bg-green-50 border-green-300 text-green-900"
          : "bg-amber-50 border-amber-300 text-amber-900"
      }`}
    >
      <div className="text-sm">
        {validation.isFullyAllocated ? (
          <div>
            <p className="font-bold">Semua menu struk sudah habis terbagi rata!</p>
            <p className="text-xs text-green-700">
              Seluruh item personal dan sharing telah dialokasikan ke anggota.
            </p>
          </div>
        ) : (
          <div>
            <p className="font-bold">
              Perhatian: Masih ada menu yang belum selesai dibagi!
            </p>
            {validation.unassignedItems.length > 0 && (
              <p className="text-xs text-amber-800 mt-0.5">
                Sisa porsi:{" "}
                {validation.unassignedItems
                  .map((it) => `${it.name} (${it.remainingQty}x)`)
                  .join(", ")}
              </p>
            )}
            {validation.unassignedSharingIndices.length > 0 && (
              <p className="text-xs text-amber-800 mt-0.5">
                Menu sharing belum ada yang makan:{" "}
                {validation.unassignedSharingIndices
                  .map((idx) => items[idx]?.name || `Item #${idx + 1}`)
                  .join(", ")}
              </p>
            )}
          </div>
        )}
      </div>
      <span
        className={`shrink-0 text-xs font-bold px-2.5 py-1 rounded-full border ${
          validation.isFullyAllocated
            ? "bg-green-100 text-green-800 border-green-300"
            : "bg-amber-100 text-amber-800 border-amber-300"
        }`}
      >
        {validation.isFullyAllocated ? "Selesai (0 Sisa)" : "Belum Selesai"}
      </span>
    </div>
  );
}
