import { beforeEach, describe, expect, it, vi } from "vitest";

const { generateContent } = vi.hoisted(() => ({
  generateContent: vi.fn(),
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

import {
  parseReceiptResponse,
  parseRupiahNumber,
  ReceiptScanError,
} from "@backend/models/receipt.model";
import { processReceiptImage } from "@backend/services/receiptScanner.service";

describe("receiptScanner.service & receipt.model", () => {
  beforeEach(() => {
    generateContent.mockReset();
  });

  it("does not retry malformed AI output", async () => {
    generateContent.mockResolvedValue({ text: "not JSON" });
    const file = new File(["receipt"], "receipt.jpg", { type: "image/jpeg" });

    await expect(processReceiptImage(file, "test-key")).rejects.toBeInstanceOf(
      ReceiptScanError
    );
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("returns valid scanned receipt data on first attempt", async () => {
    generateContent.mockResolvedValue({
      text: '{"items":[{"name":"Nasi","price":15000,"qty":1}],"tax":0,"service":0,"discount":0}',
    });
    const file = new File(["receipt"], "receipt.jpg", { type: "image/jpeg" });

    await expect(processReceiptImage(file, "test-key")).resolves.toEqual({
      items: [{ name: "Nasi", price: 15000, qty: 1 }],
      tax: 0,
      service: 0,
      discount: 0,
    });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("skips 404 deprecated models immediately and succeeds on the next model", async () => {
    generateContent
      .mockRejectedValueOnce({ status: 404, message: "Model not found" })
      .mockResolvedValueOnce({
        text: '```json\n{"items":[{"name":"Kopi Susu","price":"22.000","qty":2}],"tax":"4.400","service":0,"discount":0}\n```',
      });

    const file = new File(["receipt"], "receipt.jpg", { type: "image/jpeg" });
    const result = await processReceiptImage(file, "test-key", {
      retryDelayMs: 0,
    });

    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      items: [{ name: "Kopi Susu", price: 22000, qty: 2 }],
      tax: 4400,
      service: 0,
      discount: 0,
    });
  });

  it("retries transient 503 high demand errors and recovers automatically", async () => {
    generateContent
      .mockRejectedValueOnce({ status: 503, message: "High demand" })
      .mockResolvedValueOnce({
        text: '{"items":[{"name":"Mie Ayam","price":18000,"qty":1}],"tax":1800,"service":0,"discount":0}',
      });

    const file = new File(["receipt"], "receipt.jpg", { type: "image/jpeg" });
    const result = await processReceiptImage(file, "test-key", {
      retryDelayMs: 0,
    });

    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(result.items[0]).toEqual({ name: "Mie Ayam", price: 18000, qty: 1 });
  });

  it("fails fast without wasting retries when API key returns 401/403", async () => {
    generateContent.mockRejectedValue({ status: 403, message: "Forbidden" });
    const file = new File(["receipt"], "receipt.jpg", { type: "image/jpeg" });

    await expect(
      processReceiptImage(file, "bad-key", { retryDelayMs: 0 })
    ).rejects.toMatchObject({
      code: "AI_AUTH_ERROR",
      httpStatus: 502,
    });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("parses Indonesian Rupiah formatted strings and filters Rp 0 bonus rows when priced items exist", () => {
    expect(parseRupiahNumber("Rp 25.000,-")).toBe(25000);
    expect(parseRupiahNumber("1.250.000")).toBe(1250000);
    expect(parseRupiahNumber("25,000")).toBe(25000);

    const parsed = parseReceiptResponse(
      JSON.stringify({
        items: [
          { name: "Ayam Bakar", price: "Rp 32.000", qty: 1 },
          { name: "Free Sambal", price: 0, qty: 1 },
        ],
        tax: "3.200",
        service: 0,
        discount: 0,
      })
    );

    expect(parsed.items).toEqual([{ name: "Ayam Bakar", price: 32000, qty: 1 }]);
    expect(parsed.tax).toBe(3200);
  });
});
