"use client";

import React from "react";
import { BillData } from "@/models";
import { InputMode } from "@/controllers/useBillSessionController";
import AiScanView from "./AiScanView";
import ManualInputView from "./ManualInputView";
import SplitBillView from "./SplitBillView";

interface HomeViewProps {
  mode: InputMode;
  billData: BillData | null;
  isSplitStage: boolean;
  isScanning: boolean;
  selectedFile: File | null;
  previewUrl: string | null;
  scanError: string | null;
  onSwitchMode: (mode: InputMode) => void;
  onSelectReceiptFile: (file: File | null) => void;
  onSubmitAiScan: (e: React.FormEvent) => void;
  onConfirmBillData: (data: BillData) => void;
  onEditCurrentBill: () => void;
}

export default function HomeView({
  mode,
  billData,
  isSplitStage,
  isScanning,
  selectedFile,
  previewUrl,
  scanError,
  onSwitchMode,
  onSelectReceiptFile,
  onSubmitAiScan,
  onConfirmBillData,
  onEditCurrentBill,
}: HomeViewProps) {
  return (
    <main className="min-h-screen bg-gray-100 p-4 sm:p-6">
      <div className="max-w-2xl mx-auto mb-6 text-center">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-blue-600 tracking-tight">
          BagiDeh
        </h1>
        <p className="text-sm text-gray-600 mt-1">
          Kalkulator & Pemisah Tagihan Struk Otomatis (Split Bill Cepat & Adil)
        </p>
      </div>

      {!isSplitStage || !billData ? (
        <>
          <div className="max-w-md mx-auto mb-6 flex bg-gray-200 p-1 rounded-xl shadow-inner">
            <button
              type="button"
              onClick={() => onSwitchMode("manual")}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
                mode === "manual"
                  ? "bg-white shadow text-blue-600"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Input Manual
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode("ai")}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
                mode === "ai"
                  ? "bg-white shadow text-blue-600"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Scan AI Struk
            </button>
          </div>

          {mode === "manual" && (
            <ManualInputView
              initialData={billData}
              onSubmit={onConfirmBillData}
            />
          )}

          {mode === "ai" && (
            <AiScanView
              selectedFile={selectedFile}
              previewUrl={previewUrl}
              isScanning={isScanning}
              scanError={scanError}
              onSelectFile={onSelectReceiptFile}
              onSubmitScan={onSubmitAiScan}
              onFallbackManual={() => onSwitchMode("manual")}
            />
          )}
        </>
      ) : (
        <SplitBillView billData={billData} onEditBill={onEditCurrentBill} />
      )}
    </main>
  );
}
