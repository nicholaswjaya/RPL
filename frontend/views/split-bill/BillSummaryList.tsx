"use client";

import React from "react";
import { DetailedPersonBill, formatRupiah, MenuItem } from "@/models";

interface BillSummaryListProps {
  items: readonly MenuItem[];
  calculatedPeople: readonly DetailedPersonBill[];
  netTotal: number;
  multiplier: number;
  isFullyAllocated: boolean;
  eatersCounts: Record<number, number>;
  sharingCostsByPerson: Record<number, Record<number, number>>;
  balanceCheck: { sumOfBills: number; difference: number; isBalanced: boolean };
  copiedToast: boolean;
  onRemovePerson: (personIndex: number) => void;
  onCopyWhatsApp: () => void;
}

export default function BillSummaryList({
  items,
  calculatedPeople,
  netTotal,
  multiplier,
  isFullyAllocated,
  eatersCounts,
  sharingCostsByPerson,
  balanceCheck,
  copiedToast,
  onRemovePerson,
  onCopyWhatsApp,
}: BillSummaryListProps) {
  return (
    <div className="p-6 bg-white rounded-xl shadow-md border border-gray-100 space-y-4">
      <div className="flex justify-between items-center border-b pb-2">
        <div>
          <h3 className="text-lg font-bold text-gray-800">
            Rincian Pembagian Tagihan
          </h3>
          <p className="text-xs text-gray-500">
            Total bill: {formatRupiah(netTotal)} • Multiplier pajak:{" "}
            {multiplier.toFixed(4)}x
          </p>
        </div>
        {calculatedPeople.length > 0 && (
          <button
            type="button"
            onClick={onCopyWhatsApp}
            disabled={!isFullyAllocated}
            title={
              isFullyAllocated
                ? undefined
                : "Alokasikan semua menu sebelum membagikan ringkasan."
            }
            className="px-3 py-1.5 bg-green-600 text-white font-semibold text-xs rounded-lg hover:bg-green-700 transition flex items-center gap-1.5 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>{copiedToast ? "Tersalin!" : "Salin ke WhatsApp"}</span>
          </button>
        )}
      </div>

      {copiedToast && (
        <div className="p-2.5 bg-green-100 border border-green-300 rounded-lg text-xs text-green-800 text-center font-medium">
          Format teks WhatsApp berhasil disalin ke clipboard! Siap di-paste ke
          grup chat.
        </div>
      )}

      {calculatedPeople.length === 0 ? (
        <p className="text-sm text-gray-500 text-center py-6">
          Belum ada anggota yang ditambahkan. Masukkan nama dan pilih menu di
          atas!
        </p>
      ) : (
        <div className="space-y-4">
          {calculatedPeople.map((cp, idx) => (
            <div
              key={`${cp.person.name}-${idx}`}
              className="p-4 bg-blue-50/40 rounded-xl border border-blue-100 space-y-2 transition hover:shadow-sm"
            >
              <div className="flex justify-between items-center border-b border-blue-200 pb-1.5">
                <span className="font-bold text-blue-950 text-base">
                  {cp.person.name}
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-extrabold text-blue-600 text-base">
                    {formatRupiah(cp.totalWithTax)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemovePerson(idx)}
                    className="text-red-500 text-xs font-semibold hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                {cp.person.assignedItems.map((assigned) => (
                  <div
                    key={assigned.itemIndex}
                    className="flex justify-between text-xs text-gray-600"
                  >
                    <span>
                      {assigned.name} ({assigned.qty}x)
                    </span>
                    <span>
                      {formatRupiah(assigned.price * assigned.qty)}
                    </span>
                  </div>
                ))}

                {cp.person.sharingItems.map((itemIndex) => {
                  const item = items[itemIndex];
                  const eaters = eatersCounts[itemIndex] || 1;
                  const cost =
                    sharingCostsByPerson[cp.personIndex]?.[itemIndex] || 0;
                  return (
                    <div
                      key={`s-${itemIndex}`}
                      className="flex justify-between text-xs text-blue-900 bg-blue-100/60 px-2 py-1 rounded"
                    >
                      <span>
                        {item?.name} (Sharing 1/{eaters} orang)
                      </span>
                      <span>{formatRupiah(cost)}</span>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-between text-[11px] text-gray-400 italic pt-1 border-t border-blue-100">
                <span>Subtotal: {formatRupiah(cp.rawSubtotal)}</span>
                <span>*Termasuk pajak & biaya layanan proporsional</span>
              </div>
            </div>
          ))}

          <div className="p-3 bg-gray-50 rounded-lg text-xs text-gray-600 flex justify-between items-center border">
            <span>Total Terhitung Seluruh Anggota:</span>
            <span className="font-bold text-gray-800">
              {formatRupiah(balanceCheck.sumOfBills)}
              {balanceCheck.difference !== 0 && (
                <span className="text-[10px] text-gray-400 ml-1">
                  (selisih pembulatan:{" "}
                  {balanceCheck.difference > 0 ? "+" : ""}
                  {balanceCheck.difference} Rp)
                </span>
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
