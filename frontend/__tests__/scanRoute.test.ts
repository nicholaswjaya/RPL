import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { generateContent } = vi.hoisted(() => ({
  generateContent: vi.fn(),
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

import { POST } from "../app/api/scan/route";

describe("POST /api/scan (ScanController)", () => {
  beforeEach(() => {
    generateContent.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("returns 500 when neither GEMINI_API_KEYS nor GEMINI_API_KEY is configured", async () => {
    vi.stubEnv("GEMINI_API_KEYS", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    const request = new Request("http://localhost/api/scan", {
      method: "POST",
    });

    const response = await POST(request);
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "GEMINI_API_KEY belum dikonfigurasi di .env.local",
    });
  });

  it("returns 400 when multipart form data is malformed", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const request = new Request("http://localhost/api/scan", {
      method: "POST",
      headers: { "content-type": "multipart/form-data" },
      body: "invalid multipart body",
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Format upload tidak valid.",
    });
  });

  it("returns 400 when no file field is uploaded", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const formData = new FormData();
    const request = new Request("http://localhost/api/scan", {
      method: "POST",
      body: formData,
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Tidak ada file gambar yang diunggah",
    });
  });

  it("returns 200 with extracted receipt JSON using comma-separated GEMINI_API_KEYS", async () => {
    vi.stubEnv("GEMINI_API_KEYS", "key-primary, key-backup");
    vi.stubEnv("GEMINI_API_KEY", "");
    generateContent.mockResolvedValue({
      text: '{"items":[{"name":"Nasi Goreng","price":25000,"qty":2}],"tax":5000,"service":0,"discount":0}',
    });

    const formData = new FormData();
    formData.append(
      "file",
      new File(["fake-image-bytes"], "struk.jpg", { type: "image/jpeg" })
    );
    const request = new Request("http://localhost/api/scan", {
      method: "POST",
      body: formData,
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      items: [{ name: "Nasi Goreng", price: 25000, qty: 2 }],
      tax: 5000,
      service: 0,
      discount: 0,
    });
  });

  it("maps exhausted HTTP 429 rate-limit errors to 429 with a user-friendly Indonesian message", async () => {
    const recordedDelays: number[] = [];
    vi.spyOn(globalThis, "setTimeout").mockImplementation(((
      callback: () => void,
      ms?: number
    ) => {
      recordedDelays.push(Number(ms ?? 0));
      callback();
      return 0 as unknown as ReturnType<typeof setTimeout>;
    }) as typeof setTimeout);

    vi.stubEnv("GEMINI_API_KEY", "free-tier-key");
    generateContent.mockRejectedValue({
      status: 429,
      message: "429 Too Many Requests: Quota exceeded",
    });

    const formData = new FormData();
    formData.append(
      "file",
      new File(["fake-image-bytes"], "struk.jpg", { type: "image/jpeg" })
    );
    const request = new Request("http://localhost/api/scan", {
      method: "POST",
      body: formData,
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("15");
    expect(body.code).toBe("RATE_LIMIT_EXCEEDED");
    expect(body.error).toMatch(/tunggu beberapa detik/i);
    expect(body.error).toMatch(/Input Manual/i);
    // 3 fallback models * 2 attempts per model = 6 attempts, with 3 backoff waits
    expect(generateContent).toHaveBeenCalledTimes(6);
    expect(recordedDelays).toHaveLength(3);
    for (const ms of recordedDelays) {
      expect(ms).toBeGreaterThanOrEqual(800);
      expect(ms).toBeLessThanOrEqual(1200);
    }
  });
});
