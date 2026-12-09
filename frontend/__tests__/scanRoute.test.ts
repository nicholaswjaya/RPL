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
    vi.unstubAllEnvs();
  });

  it("returns 500 when GEMINI_API_KEY is not configured", async () => {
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

  it("returns 200 with extracted receipt JSON on valid image upload", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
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
});
