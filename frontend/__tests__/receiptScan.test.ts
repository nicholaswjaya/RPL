import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { generateContent, capturedApiKeys } = vi.hoisted(() => ({
  generateContent: vi.fn(),
  capturedApiKeys: [] as string[],
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    constructor(opts?: { apiKey?: string }) {
      if (opts?.apiKey) {
        capturedApiKeys.push(opts.apiKey);
      }
    }
    models = { generateContent };
  },
}));

import {
  parseReceiptResponse,
  parseRupiahNumber,
  ReceiptScanError,
} from "@backend/models/receipt.model";
import { parseGeminiApiKeys } from "@backend/services/env.service";
import {
  calculateBackoffWithJitter,
  DEFAULT_GEMINI_MODELS,
  processReceiptImage,
  ReceiptRateLimitError,
} from "@backend/services/receiptScanner.service";
import {
  buildReceiptCacheKey,
  scanReceiptViaApi,
} from "@/controllers/scanApi.client";

describe("receiptScanner.service, env.service & scanApi.client resilience", () => {
  beforeEach(() => {
    generateContent.mockReset();
    capturedApiKeys.length = 0;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("prioritizes lightweight high-RPM Gemini models in exact fallback order", () => {
    expect(DEFAULT_GEMINI_MODELS).toEqual([
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-3.8-flash",
    ]);
  });

  it("parses comma-separated GEMINI_API_KEYS with fallback to GEMINI_API_KEY", () => {
    expect(parseGeminiApiKeys(" key-a , key-b , key-a ", "legacy-key")).toEqual([
      "key-a",
      "key-b",
    ]);
    expect(parseGeminiApiKeys("", "legacy-key")).toEqual(["legacy-key"]);
    expect(parseGeminiApiKeys(undefined, undefined)).toEqual([]);
  });

  it("calculates exponential backoff with bounded random jitter", () => {
    expect(calculateBackoffWithJitter(1, 0, 400)).toBe(0);

    for (let i = 0; i < 20; i++) {
      const attempt1 = calculateBackoffWithJitter(1, 500, 200);
      expect(attempt1).toBeGreaterThanOrEqual(500);
      expect(attempt1).toBeLessThanOrEqual(700);

      const attempt2 = calculateBackoffWithJitter(2, 500, 200);
      expect(attempt2).toBeGreaterThanOrEqual(1000);
      expect(attempt2).toBeLessThanOrEqual(1200);
    }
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
    expect(generateContent.mock.calls[0][0].model).toBe("gemini-3.5-flash-lite");
    expect(generateContent.mock.calls[1][0].model).toBe("gemini-3.1-flash-lite");
    expect(result).toEqual({
      items: [{ name: "Kopi Susu", price: 22000, qty: 2 }],
      tax: 4400,
      service: 0,
      discount: 0,
    });
  });

  it("retries HTTP 429 max 2 attempts per model before switching to fallback model", async () => {
    generateContent
      .mockRejectedValueOnce({ status: 429, message: "Too Many Requests" })
      .mockRejectedValueOnce({ status: 429, message: "Too Many Requests" })
      .mockResolvedValueOnce({
        text: '{"items":[{"name":"Soto Ayam","price":24000,"qty":1}],"tax":2400,"service":0,"discount":0}',
      });

    const file = new File(["receipt"], "receipt.jpg", { type: "image/jpeg" });
    const result = await processReceiptImage(file, "test-key", {
      retryDelayMs: 0,
    });

    expect(generateContent).toHaveBeenCalledTimes(3);
    expect(generateContent.mock.calls[0][0].model).toBe("gemini-3.5-flash-lite");
    expect(generateContent.mock.calls[1][0].model).toBe("gemini-3.5-flash-lite");
    expect(generateContent.mock.calls[2][0].model).toBe("gemini-3.1-flash-lite");
    expect(result.items[0]).toEqual({
      name: "Soto Ayam",
      price: 24000,
      qty: 1,
    });
  });

  it("rotates to the next API key when primary key hits 429 across models", async () => {
    generateContent
      .mockRejectedValueOnce({ status: 429, message: "Key 1 rate limited" })
      .mockRejectedValueOnce({ status: 429, message: "Key 1 rate limited" })
      .mockResolvedValueOnce({
        text: '{"items":[{"name":"Teh Tarik","price":12000,"qty":1}],"tax":0,"service":0,"discount":0}',
      });

    const file = new File(["receipt"], "receipt.jpg", { type: "image/jpeg" });
    const result = await processReceiptImage(file, ["key-1", "key-2"], {
      candidateModels: ["gemini-3.5-flash-lite"],
      retryDelayMs: 0,
    });

    expect(capturedApiKeys).toEqual(["key-1", "key-2"]);
    expect(generateContent).toHaveBeenCalledTimes(3);
    expect(result.items[0].name).toBe("Teh Tarik");
  });

  it("throws ReceiptRateLimitError (HTTP 429) when all retries, models, and keys are rate-limited", async () => {
    generateContent.mockRejectedValue({
      status: 429,
      message: "RESOURCE_EXHAUSTED",
    });

    const file = new File(["receipt"], "receipt.jpg", { type: "image/jpeg" });

    await expect(
      processReceiptImage(file, "test-key", {
        candidateModels: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"],
        retryDelayMs: 0,
      })
    ).rejects.toBeInstanceOf(ReceiptRateLimitError);

    // 2 models * 2 attempts per model = 4 total calls
    expect(generateContent).toHaveBeenCalledTimes(4);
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

  it("caches scanned receipt in sessionStorage by file metadata to avoid duplicate API requests", async () => {
    const store = new Map<string, string>();
    const mockSessionStorage = {
      getItem: vi.fn((k: string) => store.get(k) ?? null),
      setItem: vi.fn((k: string, v: string) => {
        store.set(k, v);
      }),
      removeItem: vi.fn((k: string) => {
        store.delete(k);
      }),
    };
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [{ name: "Nasi Padang", price: 30000, qty: 1 }],
          tax: 3000,
          service: 0,
          discount: 0,
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );

    vi.stubGlobal("window", { sessionStorage: mockSessionStorage });
    vi.stubGlobal("fetch", mockFetch);

    const file = new File(["img-bytes"], "struk_padang.jpg", {
      type: "image/jpeg",
      lastModified: 1700000000000,
    });

    const firstScan = await scanReceiptViaApi(file);
    const secondScan = await scanReceiptViaApi(file);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(secondScan).toEqual(firstScan);
    expect(store.has(buildReceiptCacheKey(file))).toBe(true);
  });
});
