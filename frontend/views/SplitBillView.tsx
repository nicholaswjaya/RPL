"use client";

import React from "react";
import { BillData } from "@/models";
import { useSplitBillController } from "@/controllers/useSplitBillController";
import AllocationStatusBanner from "./split-bill/AllocationStatusBanner";
import BillSummaryList from "./split-bill/BillSummaryList";
import MemberOrderForm from "./split-bill/MemberOrderForm";

interface SplitBillViewProps {
  billData: BillData;
  onEditBill: () => void;
}

export default function SplitBillView({
  billData,
  onEditBill,
}: SplitBillViewProps) {
  const {
    currentName,
    draftSingleCart,
    draftSharingCart,
    copiedToast,
    inputError,
    singleItemsPool,
    sharingItemsPool,
    availableDraftPool,
    netTotal,
    multiplier,
    eatersCounts,
    sharingCostsByPerson,
    poolValidation,
    calculatedPeople,
    balanceCheck,
    updateMemberName,
    clearInputError,
    adjustSingleCartQty,
    toggleSharingCartItem,
    handleAddPerson,
    handleRemovePerson,
    handleCopyWhatsApp,
  } = useSplitBillController(billData);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <AllocationStatusBanner
        items={billData.items}
        validation={poolValidation}
      />

      <MemberOrderForm
        currentName={currentName}
        inputError={inputError}
        singleItemsPool={singleItemsPool}
        sharingItemsPool={sharingItemsPool}
        draftSingleCart={draftSingleCart}
        draftSharingCart={draftSharingCart}
        availableDraftPool={availableDraftPool}
        eatersCounts={eatersCounts}
        onChangeName={updateMemberName}
        onClearError={clearInputError}
        onAdjustSingleQty={adjustSingleCartQty}
        onToggleSharing={toggleSharingCartItem}
        onSubmitPerson={handleAddPerson}
        onEditBill={onEditBill}
      />

      <BillSummaryList
        items={billData.items}
        calculatedPeople={calculatedPeople}
        netTotal={netTotal}
        multiplier={multiplier}
        isFullyAllocated={poolValidation.isFullyAllocated}
        eatersCounts={eatersCounts}
        sharingCostsByPerson={sharingCostsByPerson}
        balanceCheck={balanceCheck}
        copiedToast={copiedToast}
        onRemovePerson={handleRemovePerson}
        onCopyWhatsApp={handleCopyWhatsApp}
      />
    </div>
  );
}
