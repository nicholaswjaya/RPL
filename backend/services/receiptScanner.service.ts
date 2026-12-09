import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";
import {
  parseReceiptResponse,
  ReceiptScanError,
  ScannedReceipt,
} from "../models/receipt.model";
import { resolveImageMimeType } from "../models/upload.model";
import { logger } from "./logger.service";

export { ReceiptScanError } from "../models/receipt.model";

export const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-flash-latest",
] as const;

const GROQ_VISION_MODEL = "meta-llama/llama-4-scout-17b-16e-instruct";

const RECEIPT_EXTRACTION_PROMPT = `Analisis gambar struk/nota pembayaran ini dan ekstrak daftar pesanan ke format JSON murni.

Format JSON HARUS persis seperti ini:
{
  "items": [
    { "name": "Nama Menu", "price": 25000, "qty": 1 }
  ],
  "tax": 0,
  "service": 0,
  "discount": 0
}

Aturan ekstraksi WAJIB:
1. "items" hanya berisi menu/produk yang dibeli (JANGAN masukkan baris Subtotal, Total, Grand Total, PB1, PPN, Tax, Service, Diskon, Tunai/Cash/QRIS, atau Kembalian).
2. "price" HARUS berupa HARGA SATUAN per 1 qty dalam bilangan bulat Rupiah (tanpa titik/koma/Rp). Contoh: jika tertulis "2x Es Teh 16.000", maka "qty": 2 dan "price": 8000. Jika tertulis "1x Nasi Goreng 25.000", maka "qty": 1 dan "price": 25000.
3. Abaikan item komplimen/bonus gratis bernilai Rp 0 atau catatan modifier tanpa harga.
4. "tax" adalah nominal pajak dalam Rupiah (PB1/PPN/Tax). Jika struk hanya menulis persentase pajak tanpa nominal, hitung nominal Rupiahnya dari subtotal. Jika tidak ada pajak, isi 0.
5. "service" adalah nominal service charge dalam Rupiah (isi 0 jika tidak ada).
6. "discount" adalah total potongan diskon/voucher dalam Rupiah positif (isi 0 jika tidak ada).
7. Kembalikan HANYA objek JSON valid tanpa markdown atau teks tambahan.`;

export interface ScanReceiptOptions {
  groqApiKey?: string;
  preferredModel?: string;
  candidateModels?: readonly string[];
  maxRetries?: number;
  retryDelayMs?: number;
  attemptTimeoutMs?: number;
  requestId?: string;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function extractErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const record = error as Record<string, unknown>;
  if (typeof record.status === "number") return record.status;
  if (typeof record.code === "number") return record.code;

  const message = typeof record.message === "string" ? record.message : "";
  const statusMatch = message.match(/\b(400|401|403|404|408|429|500|502|503|504)\b/);
  return statusMatch ? Number(statusMatch[1]) : undefined;
}

function buildModelQueue(
  preferredModel?: string,
  customCandidates?: readonly string[]
): string[] {
  const base = customCandidates && customCandidates.length > 0
    ? [...customCandidates]
    : [...DEFAULT_GEMINI_MODELS];

  if (!preferredModel) return base;
  return [preferredModel, ...base.filter((m) => m !== preferredModel)];
}

async function scanWithGroqFallback(
  base64Image: string,
  mimeType: string,
  groqApiKey: string,
  attemptTimeoutMs: number,
  requestId?: string
): Promise<ScannedReceipt> {
  const groq = new Groq({ apiKey: groqApiKey, timeout: attemptTimeoutMs });
  logger.info("ReceiptScannerService", "Attempting Groq Vision fallback", {
    requestId,
    layer: "service",
    model: GROQ_VISION_MODEL,
  });

  const completion = await groq.chat.completions.create({
    model: GROQ_VISION_MODEL,
    temperature: 0.1,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: RECEIPT_EXTRACTION_PROMPT },
          {
            type: "image_url",
            image_url: { url: `data:${mimeType};base64,${base64Image}` },
          },
        ],
      },
    ],
  });

  const content = completion.choices[0]?.message?.content || "";
  return parseReceiptResponse(content);
}

export async function processReceiptImage(
  file: File,
  apiKey: string,
  options: ScanReceiptOptions = {}
): Promise<ScannedReceipt> {
  const {
    groqApiKey = "",
    preferredModel = "",
    candidateModels,
    maxRetries = 5,
    retryDelayMs = 1200,
    attemptTimeoutMs = 12_000,
    requestId,
  } = options;

  const bytes = await file.arrayBuffer();
  const base64Image = Buffer.from(bytes).toString("base64");
  const mimeType = resolveImageMimeType(file) || "image/jpeg";

  const ai = new GoogleGenAI({ apiKey });
  const modelQueue = buildModelQueue(preferredModel, candidateModels);
  const unavailableModels = new Set<string>();
  let authFailed = false;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const activeModels = modelQueue.filter((m) => !unavailableModels.has(m));
    if (activeModels.length === 0) {
      break;
    }

    const currentModel = activeModels[(attempt - 1) % activeModels.length];
    const startedAt = Date.now();
    let responseText: string;

    try {
      logger.info("ReceiptScannerService", "Sending receipt to Gemini Vision", {
        requestId,
        layer: "service",
        attempt,
        maxRetries,
        model: currentModel,
      });

      const response = await ai.models.generateContent({
        model: currentModel,
        contents: [
          {
            role: "user",
            parts: [
              { text: RECEIPT_EXTRACTION_PROMPT },
              {
                inlineData: {
                  mimeType,
                  data: base64Image,
                },
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          temperature: 0.1,
          abortSignal: AbortSignal.timeout(attemptTimeoutMs),
        },
      });

      responseText = response.text || "";
    } catch (error: unknown) {
      const status = extractErrorStatus(error);
      const durationMs = Date.now() - startedAt;

      logger.warn("ReceiptScannerService", "Gemini attempt failed", {
        requestId,
        layer: "service",
        attempt,
        maxRetries,
        model: currentModel,
        status: status ?? "NETWORK_OR_TIMEOUT",
        durationMs,
      });

      if (status === 401 || status === 403) {
        authFailed = true;
        break;
      }

      if (status === 404) {
        unavailableModels.add(currentModel);
        continue;
      }

      if (attempt < maxRetries && retryDelayMs > 0) {
        await delay(retryDelayMs);
      }
      continue;
    }

    const parsedReceipt = parseReceiptResponse(responseText);
    logger.info("ReceiptScannerService", "Receipt scanned successfully", {
      requestId,
      layer: "service",
      attempt,
      model: currentModel,
      itemsCount: parsedReceipt.items.length,
      durationMs: Date.now() - startedAt,
    });
    return parsedReceipt;
  }

  if (groqApiKey) {
    try {
      return await scanWithGroqFallback(
        base64Image,
        mimeType,
        groqApiKey,
        attemptTimeoutMs,
        requestId
      );
    } catch (fallbackError: unknown) {
      if (fallbackError instanceof ReceiptScanError) {
        throw fallbackError;
      }
      logger.warn("ReceiptScannerService", "Groq fallback failed", {
        requestId,
        layer: "service",
        status: extractErrorStatus(fallbackError) ?? "FALLBACK_ERROR",
      });
    }
  }

  if (authFailed) {
    throw new ReceiptScanError(
      "GEMINI_API_KEY tidak valid atau akses ditolak oleh provider AI.",
      "AI_AUTH_ERROR",
      502
    );
  }

  throw new ReceiptScanError(
    "Gagal membaca struk setelah beberapa kali percobaan. Silakan coba foto yang lebih jelas atau gunakan Input Manual.",
    "AI_PROVIDER_UNAVAILABLE",
    503
  );
}
