"use client";

import React from "react";

interface AiScanViewProps {
  selectedFile: File | null;
  previewUrl: string | null;
  isScanning: boolean;
  scanError: string | null;
  onSelectFile: (file: File | null) => void;
  onSubmitScan: (e: React.FormEvent) => void;
  onFallbackManual: () => void;
}

export default function AiScanView({
  selectedFile,
  previewUrl,
  isScanning,
  scanError,
  onSelectFile,
  onSubmitScan,
  onFallbackManual,
}: AiScanViewProps) {
  const handleFormSubmit = (e: React.FormEvent) => {
    if (isScanning) {
      e.preventDefault();
      return;
    }
    onSubmitScan(e);
  };

  return (
    <div className="max-w-md mx-auto p-6 bg-white rounded-xl shadow-md border border-gray-100 text-center">
      <h2 className="text-xl font-bold mb-1 text-gray-800">Scan Struk Pakai AI</h2>
      <p className="text-xs text-gray-500 mb-4">
        Unggah foto struk restoran/kafe Anda, AI akan mengekstrak menu, harga, dan pajak otomatis.
      </p>

      {scanError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 text-left space-y-2">
          <p>{scanError}</p>
          <button
            type="button"
            onClick={onFallbackManual}
            className="text-blue-700 font-semibold underline hover:text-blue-900"
          >
            Beralih ke Input Manual →
          </button>
        </div>
      )}

      <form onSubmit={handleFormSubmit} className="space-y-4">
        <input
          type="file"
          accept="image/*"
          disabled={isScanning}
          onChange={(e) => onSelectFile(e.target.files?.[0] || null)}
          className="block w-full text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        />

        {selectedFile && (
          <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 text-left space-y-2">
            {previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Preview struk"
                className="max-h-48 mx-auto rounded-md object-contain border border-gray-200 bg-white"
              />
            )}
            <div className="flex justify-between items-center text-xs text-gray-600">
              <span className="truncate font-medium max-w-[220px]">
                {selectedFile.name}
              </span>
              <span className="text-gray-400">
                {(selectedFile.size / 1024).toFixed(0)} KB
              </span>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={isScanning}
          aria-busy={isScanning}
          className="w-full bg-blue-600 text-white font-semibold py-3 rounded-lg shadow hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <span>
            {isScanning ? "Sedang Menganalisis Struk..." : "Mulai Scan Struk"}
          </span>
        </button>
      </form>
    </div>
  );
}
