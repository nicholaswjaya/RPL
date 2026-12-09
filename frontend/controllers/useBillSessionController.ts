"use client";

import { useCallback, useEffect, useState } from "react";
import { BillData } from "@/models";
import { scanReceiptViaApi } from "./scanApi.client";

export type InputMode = "manual" | "ai";

export function useBillSessionController() {
  const [mode, setMode] = useState<InputMode>("manual");
  const [billData, setBillData] = useState<BillData | null>(null);
  const [isEditingBill, setIsEditingBill] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  const switchMode = useCallback((nextMode: InputMode) => {
    setMode(nextMode);
    setScanError(null);
  }, []);

  const selectReceiptFile = useCallback((file: File | null) => {
    setSelectedFile(file);
    setScanError(null);
  }, []);

  const confirmBillData = useCallback((data: BillData) => {
    setBillData(data);
    setIsEditingBill(false);
    setScanError(null);
  }, []);

  const editCurrentBill = useCallback(() => {
    setMode("manual");
    setIsEditingBill(true);
    setScanError(null);
  }, []);

  const submitAiScan = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedFile) {
        setScanError("Pilih foto struk terlebih dahulu!");
        return;
      }

      setIsScanning(true);
      setScanError(null);

      try {
        const scannedBill = await scanReceiptViaApi(selectedFile);
        confirmBillData(scannedBill);
      } catch (err: unknown) {
        setScanError(
          err instanceof Error ? err.message : "Gagal memproses struk dengan AI."
        );
      } finally {
        setIsScanning(false);
      }
    },
    [selectedFile, confirmBillData]
  );

  const isSplitStage = Boolean(billData) && !isEditingBill;

  return {
    mode,
    billData,
    isSplitStage,
    isScanning,
    selectedFile,
    previewUrl,
    scanError,
    switchMode,
    selectReceiptFile,
    submitAiScan,
    confirmBillData,
    editCurrentBill,
  };
}
