export interface BillItem {
  price: number;
  qty: number;
}

export interface MenuItem extends BillItem {
  name: string;
  isSharing: boolean;
}

export interface BillData {
  items: MenuItem[];
  taxRate: number;
  taxAmount: number;
  service: number;
  discount: number;
}

export interface BillTotalsResult {
  subtotal: number;
  taxAmount: number;
  grandTotal: number;
  multiplier: number;
}

export function sanitizePercentage(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  if (value > 100) return 100;
  return value;
}

export function sanitizeCurrency(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value);
}

export function formatRupiah(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp ${safeAmount.toLocaleString("id-ID")}`;
}

export function calculateBillTotals(
  items: readonly BillItem[],
  taxRate: number,
  service: number,
  discount: number
): BillTotalsResult {
  const safeTaxRate = sanitizePercentage(taxRate);
  const safeService = sanitizeCurrency(service);
  const safeDiscount = sanitizeCurrency(discount);

  const subtotal = items.reduce((total, item) => {
    const itemPrice = Number.isFinite(item.price) ? Math.max(0, item.price) : 0;
    const itemQty = Number.isFinite(item.qty) ? Math.max(0, item.qty) : 0;
    return total + itemPrice * itemQty;
  }, 0);

  const taxAmount = (subtotal * safeTaxRate) / 100;
  const rawGrandTotal = subtotal + taxAmount + safeService - safeDiscount;
  const grandTotal = Math.max(0, Math.round(rawGrandTotal));
  const multiplier = subtotal > 0 ? grandTotal / subtotal : 1;

  return {
    subtotal,
    taxAmount,
    grandTotal,
    multiplier,
  };
}

export function resolveBillSummary(billData: BillData): BillTotalsResult {
  const safeService = sanitizeCurrency(billData.service);
  const safeDiscount = sanitizeCurrency(billData.discount);

  const subtotal = billData.items.reduce((total, item) => {
    const itemPrice = Number.isFinite(item.price) ? Math.max(0, item.price) : 0;
    const itemQty = Number.isFinite(item.qty) ? Math.max(0, item.qty) : 0;
    return total + itemPrice * itemQty;
  }, 0);

  const taxAmount =
    typeof billData.taxAmount === "number" && Number.isFinite(billData.taxAmount)
      ? Math.max(0, billData.taxAmount)
      : (subtotal * sanitizePercentage(billData.taxRate)) / 100;

  const grandTotal = Math.max(
    0,
    Math.round(subtotal + taxAmount + safeService - safeDiscount)
  );
  const multiplier = subtotal > 0 ? grandTotal / subtotal : 1;

  return {
    subtotal,
    taxAmount,
    grandTotal,
    multiplier,
  };
}

export function validateManualBillItems(items: readonly MenuItem[]): string | null {
  if (items.length === 0) {
    return "Minimal harus ada 1 menu dalam struk!";
  }
  if (items.some((item) => !item.name.trim())) {
    return "Semua menu harus memiliki nama!";
  }
  if (items.some((item) => !Number.isFinite(item.price) || item.price <= 0)) {
    return "Harga menu harus lebih besar dari Rp 0!";
  }
  if (items.some((item) => !Number.isFinite(item.qty) || item.qty < 1)) {
    return "Jumlah kuantitas (Qty) minimal 1!";
  }
  return null;
}
