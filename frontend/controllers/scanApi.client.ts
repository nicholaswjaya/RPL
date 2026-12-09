import {
  BillData,
  normalizeReceiptData,
  RawReceiptPayload,
  validateScannedReceipt,
} from "@/models";

export const MAX_RECEIPT_IMAGE_WIDTH = 1024;
export const RECEIPT_JPEG_QUALITY = 0.75;
const RECEIPT_CACHE_PREFIX = "bagideh:receipt-scan:v1";

export function buildReceiptCacheKey(
  file: Pick<File, "name" | "size" | "lastModified">
): string {
  return `${RECEIPT_CACHE_PREFIX}:${file.name}:${file.size}:${file.lastModified}`;
}

export function getCachedReceiptPayload(
  file: Pick<File, "name" | "size" | "lastModified">
): RawReceiptPayload | null {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return null;
  }

  const cacheKey = buildReceiptCacheKey(file);
  try {
    const raw = window.sessionStorage.getItem(cacheKey);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      window.sessionStorage.removeItem(cacheKey);
      return null;
    }

    return parsed as RawReceiptPayload;
  } catch {
    try {
      window.sessionStorage.removeItem(cacheKey);
    } catch {
      // Ignore storage access errors in restricted environments
    }
    return null;
  }
}

export function setCachedReceiptPayload(
  file: Pick<File, "name" | "size" | "lastModified">,
  payload: RawReceiptPayload
): void {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return;
  }

  try {
    const cacheKey = buildReceiptCacheKey(file);
    window.sessionStorage.setItem(cacheKey, JSON.stringify(payload));
  } catch {
    // Ignore QuotaExceededError or disabled sessionStorage
  }
}

export async function compressReceiptImageForUpload(file: File): Promise<File> {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    typeof Image === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return file;
  }

  return new Promise<File>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width <= 0 || height <= 0) {
          resolve(file);
          return;
        }

        if (width > MAX_RECEIPT_IMAGE_WIDTH) {
          const aspectRatio = height / width;
          width = MAX_RECEIPT_IMAGE_WIDTH;
          height = Math.max(1, Math.round(MAX_RECEIPT_IMAGE_WIDTH * aspectRatio));
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^.]+$/, "") || "receipt";
            resolve(
              new File([blob], `${baseName}.jpg`, {
                type: "image/jpeg",
                lastModified: file.lastModified,
              })
            );
          },
          "image/jpeg",
          RECEIPT_JPEG_QUALITY
        );
      } catch {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export const optimizeReceiptImageForUpload = compressReceiptImageForUpload;

export async function scanReceiptViaApi(file: File): Promise<BillData> {
  const cachedPayload = getCachedReceiptPayload(file);
  if (cachedPayload) {
    const cachedNormalized = normalizeReceiptData(cachedPayload);
    const cachedValidationError = validateScannedReceipt(cachedNormalized);
    if (!cachedValidationError) {
      return cachedNormalized;
    }
  }

  const preparedFile = await compressReceiptImageForUpload(file);
  const formData = new FormData();
  formData.append("file", preparedFile);

  const response = await fetch("/api/scan", {
    method: "POST",
    body: formData,
  });

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(
      `Server mengembalikan respons tak terduga (${response.status}). Pastikan endpoint /api/scan aktif.`
    );
  }

  const payload: RawReceiptPayload & { error?: string } = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || "Gagal memproses struk dengan AI.");
  }

  const normalized = normalizeReceiptData(payload);
  const validationError = validateScannedReceipt(normalized);
  if (validationError) {
    throw new Error(validationError);
  }

  setCachedReceiptPayload(file, payload);
  return normalized;
}
