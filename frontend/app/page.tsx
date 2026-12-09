"use client";

import { useBillSessionController } from "@/controllers/useBillSessionController";
import HomeView from "@/views/HomeView";

export default function HomePage() {
  const session = useBillSessionController();

  return (
    <HomeView
      mode={session.mode}
      billData={session.billData}
      isSplitStage={session.isSplitStage}
      isScanning={session.isScanning}
      selectedFile={session.selectedFile}
      previewUrl={session.previewUrl}
      scanError={session.scanError}
      onSwitchMode={session.switchMode}
      onSelectReceiptFile={session.selectReceiptFile}
      onSubmitAiScan={session.submitAiScan}
      onConfirmBillData={session.confirmBillData}
      onEditCurrentBill={session.editCurrentBill}
    />
  );
}
