export interface ReceiptItem {
  name: string;
  price: number;
  qty: number;
}

export interface ScannedReceipt {
  items: ReceiptItem[];
  tax: number;
  service: number;
  discount: number;
}

export type ReceiptScanErrorCode =
  | "INVALID_AI_RESPONSE"
  | "EMPTY_RECEIPT_ITEMS"
  | "AI_AUTH_ERROR"
  | "AI_PROVIDER_UNAVAILABLE";

export class ReceiptScanError extends Error {
  public readonly code: ReceiptScanErrorCode;
  public readonly httpStatus: number;

  constructor(
    message: string,
    code: ReceiptScanErrorCode = "AI_PROVIDER_UNAVAILABLE",
    httpStatus = 503
  ) {
    super(message);
    this.name = "ReceiptScanError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Safely parses numeric values from AI output, supporting Indonesian Rupiah formatting
 * such as "25.000", "Rp 25.000,-", "1.250.000", "25,000", or plain numbers.
 */
export function parseRupiahNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : fallback;
  }

  if (typeof value !== "string") {
    return fallback;
  }

  const cleaned = value
    .replace(/rp\.?|idr/gi, "")
    .replace(/,-$/g, "")
    .trim();

  if (!cleaned) {
    return fallback;
  }

  // Indonesian format: 25.000 or 1.250.000 or 25.000,50
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    const normalized = cleaned.replace(/\./g, "").replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  // English thousands format: 25,000 or 1,250,000.50
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(cleaned)) {
    const normalized = cleaned.replace(/,/g, "");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  // Comma decimal without thousands: 10,5
  if (/^-?\d+,\d+$/.test(cleaned)) {
    const parsed = Number(cleaned.replace(",", "."));
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  const stripped = cleaned.replace(/[^\d.-]/g, "");
  if (!stripped) {
    return fallback;
  }

  const parsed = Number(stripped);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function extractJsonObject(rawText: string): string | null {
  const withoutFences = rawText
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

  const startIdx = withoutFences.indexOf("{");
  const endIdx = withoutFences.lastIndexOf("}");
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return null;
  }

  return withoutFences.slice(startIdx, endIdx + 1);
}

export function parseReceiptResponse(responseText: string): ScannedReceipt {
  const jsonText = extractJsonObject(responseText);
  if (!jsonText) {
    throw new ReceiptScanError(
      "AI tidak mengembalikan format JSON yang sesuai.",
      "INVALID_AI_RESPONSE",
      502
    );
  }

  let parsedData: unknown;
  try {
    parsedData = JSON.parse(jsonText);
  } catch {
    throw new ReceiptScanError(
      "AI mengembalikan data struk yang tidak valid.",
      "INVALID_AI_RESPONSE",
      502
    );
  }

  if (
    !isRecord(parsedData) ||
    !Array.isArray(parsedData.items) ||
    parsedData.items.length === 0
  ) {
    throw new ReceiptScanError(
      "Hasil AI tidak memiliki array 'items' yang valid.",
      "EMPTY_RECEIPT_ITEMS",
      422
    );
  }

  const mappedItems: ReceiptItem[] = parsedData.items.map((value, index) => {
    const item = isRecord(value) ? value : {};
    const rawName = typeof item.name === "string" ? item.name.trim() : "";
    const price = Math.max(0, Math.round(parseRupiahNumber(item.price, 0)));
    const rawQty = parseRupiahNumber(item.qty, 1);
    const qty = rawQty > 0 ? Math.max(1, Math.floor(rawQty)) : 1;

    return {
      name: rawName || `Item Struk ${index + 1}`,
      price,
      qty,
    };
  });

  // Filter out Rp 0 complimentary/modifier rows only when valid priced items exist
  const pricedItems = mappedItems.filter((item) => item.price > 0);
  const finalItems = pricedItems.length > 0 ? pricedItems : mappedItems;

  return {
    items: finalItems,
    tax: Math.max(0, Math.round(parseRupiahNumber(parsedData.tax, 0))),
    service: Math.max(0, Math.round(parseRupiahNumber(parsedData.service, 0))),
    discount: Math.max(0, Math.round(parseRupiahNumber(parsedData.discount, 0))),
  };
}
