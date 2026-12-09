import { NextResponse } from "next/server";
import { ReceiptScanError } from "../models/receipt.model";
import { validateReceiptUpload } from "../models/upload.model";
import { resolveAiProviderConfig } from "../services/env.service";
import { createRequestId, logger } from "../services/logger.service";
import {
  DEFAULT_RATE_LIMIT_MESSAGE,
  processReceiptImage,
  ReceiptRateLimitError,
} from "../services/receiptScanner.service";

function isRateLimitFailure(error: unknown): boolean {
  if (error instanceof ReceiptRateLimitError) return true;
  if (error instanceof ReceiptScanError && error.httpStatus === 429) return true;
  if (typeof error === "object" && error !== null) {
    const record = error as Record<string, unknown>;
    if (record.status === 429 || record.code === 429) return true;
  }
  return false;
}

export class ScanController {
  public static async handlePost(req: Request): Promise<NextResponse> {
    const requestId = createRequestId();

    try {
      const { geminiApiKeys, groqApiKey, preferredGeminiModel } =
        resolveAiProviderConfig();

      if (geminiApiKeys.length === 0) {
        logger.warn("ScanController", "Missing GEMINI_API_KEY configuration", {
          requestId,
          layer: "controller",
        });
        return NextResponse.json(
          { error: "GEMINI_API_KEY belum dikonfigurasi di .env.local" },
          { status: 500 }
        );
      }

      let formData: FormData;
      try {
        formData = await req.formData();
      } catch {
        return NextResponse.json(
          { error: "Format upload tidak valid." },
          { status: 400 }
        );
      }

      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Tidak ada file gambar yang diunggah" },
          { status: 400 }
        );
      }

      const uploadError = validateReceiptUpload(file);
      if (uploadError) {
        return NextResponse.json(
          { error: uploadError.message },
          { status: uploadError.status }
        );
      }

      const scannedReceipt = await processReceiptImage(file, geminiApiKeys, {
        groqApiKey,
        preferredModel: preferredGeminiModel,
        requestId,
      });

      return NextResponse.json(scannedReceipt, { status: 200 });
    } catch (error: unknown) {
      if (isRateLimitFailure(error)) {
        const message =
          error instanceof ReceiptRateLimitError && error.message
            ? error.message
            : DEFAULT_RATE_LIMIT_MESSAGE;

        logger.warn("ScanController", "POST /api/scan hit AI rate limit", {
          requestId,
          layer: "controller",
          status: 429,
          code: "RATE_LIMIT_EXCEEDED",
        });

        return NextResponse.json(
          {
            error: message,
            code: "RATE_LIMIT_EXCEEDED",
          },
          {
            status: 429,
            headers: { "Retry-After": "15" },
          }
        );
      }

      const isScanError = error instanceof ReceiptScanError;
      const status = isScanError ? error.httpStatus : 500;
      const code = isScanError ? error.code : "INTERNAL_ERROR";

      logger.error("ScanController", "POST /api/scan failed", {
        requestId,
        layer: "controller",
        status,
        code,
      });

      return NextResponse.json(
        {
          error: isScanError
            ? error.message
            : "Terjadi kesalahan pada sistem backend.",
          code,
        },
        { status }
      );
    }
  }
}
