import {
  BillData,
  normalizeReceiptData,
  RawReceiptPayload,
  validateScannedReceipt,
} from "@/models";

const COMPRESSION_THRESHOLD_BYTES = 1.5 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1600;
const JPEG_QUALITY = 0.85;

export async function optimizeReceiptImageForUpload(file: File): Promise<File> {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    (file.size <= COMPRESSION_THRESHOLD_BYTES && file.type.startsWith("image/"))
  ) {
    return file;
  }

  return new Promise<File>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        let { width, height } = img;
        if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
          const ratio = Math.min(
            MAX_IMAGE_DIMENSION / width,
            MAX_IMAGE_DIMENSION / height
          );
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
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
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^.]+$/, "") || "receipt";
            resolve(
              new File([blob], `${baseName}.jpg`, {
                type: "image/jpeg",
                lastModified: Date.now(),
              })
            );
          },
          "image/jpeg",
          JPEG_QUALITY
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

export async function scanReceiptViaApi(file: File): Promise<BillData> {
  const preparedFile = await optimizeReceiptImageForUpload(file);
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

  return normalized;
}
