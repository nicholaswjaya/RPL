"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  allocateSharingCosts,
  BillData,
  calculateIndividualBill,
  calculateSingleItemsSubtotal,
  computeRemainingSinglePool,
  countEatersPerItem,
  DetailedPersonBill,
  formatWhatsAppSummary,
  hasDuplicatePersonName,
  MenuItem,
  PersonAssignment,
  reconcilePersonBillTotals,
  resolveBillSummary,
  validateAllocationPool,
  verifyBillSumBalance,
  WhatsAppPersonData,
} from "@/models";

export interface IndexedMenuItem {
  item: MenuItem;
  index: number;
}

export function useSplitBillController(billData: BillData) {
  const [people, setPeople] = useState<PersonAssignment[]>([]);
  const [currentName, setCurrentName] = useState("");
  const [draftSingleCart, setDraftSingleCart] = useState<Record<number, number>>({});
  const [draftSharingCart, setDraftSharingCart] = useState<Record<number, boolean>>({});
  const [copiedToast, setCopiedToast] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const singleItemsPool = useMemo<IndexedMenuItem[]>(
    () =>
      billData.items
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => !item.isSharing),
    [billData.items]
  );

  const sharingItemsPool = useMemo<IndexedMenuItem[]>(
    () =>
      billData.items
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => item.isSharing),
    [billData.items]
  );

  const committedRemainingPool = useMemo(
    () => computeRemainingSinglePool(billData.items, people),
    [billData.items, people]
  );

  const availableDraftPool = useMemo(() => {
    const available: Record<number, number> = {};
    for (const [idxStr, committedQty] of Object.entries(committedRemainingPool)) {
      const idx = Number(idxStr);
      const inDraft = draftSingleCart[idx] || 0;
      available[idx] = Math.max(0, committedQty - inDraft);
    }
    return available;
  }, [committedRemainingPool, draftSingleCart]);

  const { grandTotal: netTotal, multiplier } = useMemo(
    () => resolveBillSummary(billData),
    [billData]
  );

  const eatersCounts = useMemo(() => countEatersPerItem(people), [people]);

  const sharingCostsByPerson = useMemo(
    () => allocateSharingCosts(billData.items, people),
    [billData.items, people]
  );

  const poolValidation = useMemo(
    () =>
      validateAllocationPool(billData.items, committedRemainingPool, eatersCounts),
    [billData.items, committedRemainingPool, eatersCounts]
  );

  const calculatedPeople = useMemo<DetailedPersonBill[]>(() => {
    const rawBills: DetailedPersonBill[] = people.map((person, personIndex) => {
      const singleSubtotal = calculateSingleItemsSubtotal(person.assignedItems);
      const sharingSubtotal = Object.values(
        sharingCostsByPerson[personIndex] || {}
      ).reduce((sum, cost) => sum + cost, 0);

      const { rawSubtotal, totalWithTax } = calculateIndividualBill(
        singleSubtotal,
        sharingSubtotal,
        multiplier
      );

      return {
        name: person.name,
        person,
        personIndex,
        singleSubtotal,
        sharingSubtotal,
        rawSubtotal,
        totalWithTax,
      };
    });

    return poolValidation.isFullyAllocated
      ? reconcilePersonBillTotals(rawBills, multiplier, netTotal)
      : rawBills;
  }, [people, sharingCostsByPerson, multiplier, poolValidation.isFullyAllocated, netTotal]);

  const balanceCheck = useMemo(
    () => verifyBillSumBalance(calculatedPeople, netTotal),
    [calculatedPeople, netTotal]
  );

  const updateMemberName = useCallback((name: string) => {
    setCurrentName(name);
    setInputError(null);
  }, []);

  const clearInputError = useCallback(() => {
    setInputError(null);
  }, []);

  const adjustSingleCartQty = useCallback(
    (itemIndex: number, delta: number) => {
      setDraftSingleCart((prevCart) => {
        const currentInCart = prevCart[itemIndex] || 0;
        const maxCommitted = committedRemainingPool[itemIndex] ?? 0;
        const nextQty = currentInCart + delta;

        if (nextQty < 0 || nextQty > maxCommitted) {
          return prevCart;
        }

        const updated = { ...prevCart };
        if (nextQty === 0) {
          delete updated[itemIndex];
        } else {
          updated[itemIndex] = nextQty;
        }
        return updated;
      });
      setInputError(null);
    },
    [committedRemainingPool]
  );

  const toggleSharingCartItem = useCallback((itemIndex: number) => {
    setDraftSharingCart((prev) => ({
      ...prev,
      [itemIndex]: !prev[itemIndex],
    }));
    setInputError(null);
  }, []);

  const handleAddPerson = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmedName = currentName.trim();
      if (!trimmedName) {
        setInputError("Masukkan nama orang terlebih dahulu!");
        return;
      }

      if (
        hasDuplicatePersonName(
          trimmedName,
          people.map((person) => person.name)
        )
      ) {
        setInputError("Nama anggota sudah digunakan. Gunakan nama yang berbeda.");
        return;
      }

      const assignedSingle = Object.entries(draftSingleCart)
        .filter(([, qty]) => qty > 0)
        .map(([itemIndexStr, qty]) => {
          const index = Number(itemIndexStr);
          const originalItem = billData.items[index];
          return {
            itemIndex: index,
            name: originalItem ? originalItem.name : `Item #${index + 1}`,
            price: originalItem ? originalItem.price : 0,
            qty,
          };
        });

      const assignedSharing = Object.keys(draftSharingCart)
        .map(Number)
        .filter((itemIndex) => draftSharingCart[itemIndex]);

      if (assignedSingle.length === 0 && assignedSharing.length === 0) {
        setInputError(
          "Pilih minimal 1 menu (Single atau Sharing) untuk orang ini!"
        );
        return;
      }

      setPeople((prev) => [
        ...prev,
        {
          name: trimmedName,
          assignedItems: assignedSingle,
          sharingItems: assignedSharing,
        },
      ]);

      setCurrentName("");
      setDraftSingleCart({});
      setDraftSharingCart({});
      setInputError(null);
    },
    [currentName, people, draftSingleCart, draftSharingCart, billData.items]
  );

  const handleRemovePerson = useCallback((personIndex: number) => {
    setPeople((prev) => prev.filter((_, idx) => idx !== personIndex));
  }, []);

  const handleCopyWhatsApp = useCallback(async () => {
    const whatsAppData: WhatsAppPersonData[] = calculatedPeople.map((cp) => ({
      name: cp.person.name,
      totalWithTax: cp.totalWithTax,
      assignedItems: cp.person.assignedItems.map((ai) => ({
        name: ai.name,
        qty: ai.qty,
        price: ai.price,
      })),
      sharingItemsNames: cp.person.sharingItems.map((idx) => {
        const item = billData.items[idx];
        const eaters = eatersCounts[idx] || 1;
        const cost = sharingCostsByPerson[cp.personIndex]?.[idx] || 0;
        return {
          name: item ? item.name : `Menu #${idx + 1}`,
          eaters,
          cost,
        };
      }),
    }));

    const message = formatWhatsAppSummary(whatsAppData, netTotal);
    try {
      await navigator.clipboard.writeText(message);
      setCopiedToast(true);
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
      toastTimeoutRef.current = setTimeout(() => {
        setCopiedToast(false);
      }, 3000);
    } catch {
      alert("Gagal menyalin teks ke clipboard. Silakan salin manual.");
    }
  }, [calculatedPeople, billData.items, eatersCounts, sharingCostsByPerson, netTotal]);

  return {
    people,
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
  };
}
