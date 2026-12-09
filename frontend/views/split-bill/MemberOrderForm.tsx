"use client";

import React from "react";
import { formatRupiah } from "@/models";
import { IndexedMenuItem } from "@/controllers/useSplitBillController";

interface MemberOrderFormProps {
  currentName: string;
  inputError: string | null;
  singleItemsPool: readonly IndexedMenuItem[];
  sharingItemsPool: readonly IndexedMenuItem[];
  draftSingleCart: Record<number, number>;
  draftSharingCart: Record<number, boolean>;
  availableDraftPool: Record<number, number>;
  eatersCounts: Record<number, number>;
  onChangeName: (name: string) => void;
  onClearError: () => void;
  onAdjustSingleQty: (itemIndex: number, delta: number) => void;
  onToggleSharing: (itemIndex: number) => void;
  onSubmitPerson: (e: React.FormEvent) => void;
  onEditBill: () => void;
}

export default function MemberOrderForm({
  currentName,
  inputError,
  singleItemsPool,
  sharingItemsPool,
  draftSingleCart,
  draftSharingCart,
  availableDraftPool,
  eatersCounts,
  onChangeName,
  onClearError,
  onAdjustSingleQty,
  onToggleSharing,
  onSubmitPerson,
  onEditBill,
}: MemberOrderFormProps) {
  return (
    <div className="p-6 bg-white rounded-xl shadow-md border border-gray-100">
      <div className="flex justify-between items-center mb-4 border-b pb-2">
        <div>
          <h2 className="text-xl font-bold text-gray-800">Pembagian Bill</h2>
          <p className="text-xs text-gray-500">
            Pilih menu untuk tiap teman yang ikut patungan
          </p>
        </div>
        <button
          type="button"
          onClick={onEditBill}
          className="text-xs text-blue-600 hover:text-blue-800 font-semibold px-2.5 py-1.5 bg-blue-50 rounded-lg hover:bg-blue-100 transition"
        >
          ← Edit Struk
        </button>
      </div>

      {inputError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex justify-between items-center">
          <span>{inputError}</span>
          <button
            type="button"
            onClick={onClearError}
            className="font-bold text-red-500 hover:text-red-700 ml-2"
          >
            Tutup
          </button>
        </div>
      )}

      <form onSubmit={onSubmitPerson} className="space-y-5">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Nama Anggota / Teman
          </label>
          <input
            type="text"
            placeholder="Contoh: Budi, Ani, Dedi..."
            value={currentName}
            onChange={(e) => onChangeName(e.target.value)}
            className="w-full p-2.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {singleItemsPool.length > 0 && (
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-xs font-semibold text-gray-700">
                Pilih Menu Personal (Single):
              </label>
              <span className="text-[11px] text-gray-500">
                Gunakan (+) / (-) untuk alokasi porsi
              </span>
            </div>
            <div className="space-y-2">
              {singleItemsPool.map(({ item, index }) => {
                const inCart = draftSingleCart[index] || 0;
                const remainingQty = availableDraftPool[index] ?? 0;

                return (
                  <div
                    key={index}
                    className="flex justify-between items-center p-2.5 bg-gray-50 rounded-lg border text-sm"
                  >
                    <div>
                      <span className="font-semibold text-gray-800">
                        {item.name}
                      </span>
                      <span className="text-xs text-gray-500 block">
                        {formatRupiah(item.price)} | Sisa Pool:{" "}
                        <strong
                          className={
                            remainingQty > 0 ? "text-blue-600" : "text-gray-400"
                          }
                        >
                          {remainingQty} porsi
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onAdjustSingleQty(index, -1)}
                        disabled={inCart <= 0}
                        className="w-8 h-8 bg-red-100 text-red-600 font-bold rounded-lg disabled:opacity-30 hover:bg-red-200 transition"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-bold text-gray-800">
                        {inCart}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAdjustSingleQty(index, 1)}
                        disabled={remainingQty <= 0}
                        className="w-8 h-8 bg-green-100 text-green-700 font-bold rounded-lg disabled:opacity-30 hover:bg-green-200 transition"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {sharingItemsPool.length > 0 && (
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-xs font-semibold text-blue-700">
                Centang Jika Ikut Makan Menu Sharing:
              </label>
              <span className="text-[11px] text-blue-600">
                Biaya otomatis dibagi rata
              </span>
            </div>
            <div className="space-y-2">
              {sharingItemsPool.map(({ item, index }) => {
                const isChecked = Boolean(draftSharingCart[index]);
                const totalSharingPrice = item.price * item.qty;
                const currentEaters = eatersCounts[index] || 0;

                return (
                  <label
                    key={index}
                    className={`flex justify-between items-center p-3 rounded-lg border cursor-pointer transition text-sm ${
                      isChecked
                        ? "bg-blue-50 border-blue-400 font-semibold"
                        : "bg-gray-50 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleSharing(index)}
                        className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                      />
                      <div>
                        <span className="text-gray-800">{item.name}</span>
                        <span className="text-xs text-gray-500 block">
                          Total: {formatRupiah(totalSharingPrice)} ({item.qty}x)
                        </span>
                      </div>
                    </div>
                    <span className="text-xs text-blue-700 bg-blue-100/70 px-2.5 py-1 rounded-full border border-blue-200">
                      {currentEaters} orang ikut
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="submit"
          className="w-full bg-blue-600 text-white font-semibold py-3 rounded-lg shadow hover:bg-blue-700 transition text-sm"
        >
          + Simpan Pesanan Anggota
        </button>
      </form>
    </div>
  );
}
