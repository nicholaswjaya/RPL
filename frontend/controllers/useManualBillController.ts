"use client";

import { useCallback, useMemo, useState } from "react";
import {
  BillData,
  calculateBillTotals,
  MenuItem,
  sanitizeCurrency,
  sanitizePercentage,
  validateManualBillItems,
} from "@/models";

const createEmptyMenuItem = (): MenuItem => ({
  name: "",
  price: 0,
  qty: 1,
  isSharing: false,
});

export function useManualBillController(
  initialData: BillData | null | undefined,
  onSubmit: (data: BillData) => void
) {
  const [items, setItems] = useState<MenuItem[]>(() =>
    initialData?.items && initialData.items.length > 0
      ? initialData.items.map((item) => ({ ...item }))
      : [createEmptyMenuItem()]
  );

  const [taxRate, setTaxRate] = useState<number>(() => initialData?.taxRate ?? 10);
  const [service, setService] = useState<number>(() => initialData?.service ?? 0);
  const [discount, setDiscount] = useState<number>(() => initialData?.discount ?? 0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const addItem = useCallback(() => {
    setItems((prev) => [...prev, createEmptyMenuItem()]);
  }, []);

  const removeItem = useCallback((index: number) => {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }, []);

  const updateItem = useCallback(
    <K extends keyof MenuItem>(index: number, field: K, value: MenuItem[K]) => {
      setItems((prev) =>
        prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
      );
      setErrorMessage(null);
    },
    []
  );

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const totals = useMemo(
    () => calculateBillTotals(items, taxRate, service, discount),
    [items, taxRate, service, discount]
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const validationError = validateManualBillItems(items);
      if (validationError) {
        setErrorMessage(validationError);
        return;
      }

      setErrorMessage(null);
      onSubmit({
        items: items.map((item) => ({
          ...item,
          name: item.name.trim(),
          price: sanitizeCurrency(item.price),
          qty: Math.max(1, Math.floor(item.qty)),
        })),
        taxRate: sanitizePercentage(taxRate),
        taxAmount: totals.taxAmount,
        service: sanitizeCurrency(service),
        discount: sanitizeCurrency(discount),
      });
    },
    [items, taxRate, totals.taxAmount, service, discount, onSubmit]
  );

  return {
    items,
    taxRate,
    service,
    discount,
    totals,
    errorMessage,
    setTaxRate,
    setService,
    setDiscount,
    addItem,
    removeItem,
    updateItem,
    clearError,
    handleSubmit,
  };
}
