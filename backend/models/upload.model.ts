export const MAX_RECEIPT_IMAGE_SIZE_BYTES = 4 * 1024 * 1024;

export interface ReceiptUploadValidationError {
  message: string;
  status: 400 | 413;
}

const EXTENSION_MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".heic": "image/heic",
  ".heif": "image/heif",
};

export function resolveImageMimeType(
  file: Pick<File, "type"> & { name?: string }
): string {
  const normalizedType = (file.type || "").trim().toLowerCase();
  if (normalizedType.startsWith("image/")) {
    return normalizedType;
  }

  if (!normalizedType && typeof file.name === "string") {
    const lowerName = file.name.toLowerCase();
    for (const [ext, mime] of Object.entries(EXTENSION_MIME_MAP)) {
      if (lowerName.endsWith(ext)) {
        return mime;
      }
    }
  }

  return normalizedType;
}

export function validateReceiptUpload(
  file: Pick<File, "type" | "size"> & { name?: string }
): ReceiptUploadValidationError | null {
  if (file.size === 0) {
    return { message: "File gambar tidak boleh kosong.", status: 400 };
  }

  const effectiveMime = resolveImageMimeType(file);
  if (!effectiveMime.startsWith("image/")) {
    return { message: "File harus berupa gambar.", status: 400 };
  }

  if (file.size > MAX_RECEIPT_IMAGE_SIZE_BYTES) {
    return {
      message: "Ukuran gambar maksimal 4 MB.",
      status: 413,
    };
  }

  return null;
}
