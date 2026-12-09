import fs from "node:fs";
import path from "node:path";

export interface AiProviderConfig {
  geminiApiKey: string;
  groqApiKey: string;
  preferredGeminiModel: string;
}

function readEnvLocalFallback(): Record<string, string> {
  if (process.env.NODE_ENV === "test") {
    return {};
  }

  const candidatePaths = [
    path.resolve(process.cwd(), ".env.local"),
    path.resolve(process.cwd(), "..", ".env.local"),
  ];

  for (const envPath of candidatePaths) {
    try {
      if (!fs.existsSync(envPath)) continue;
      const content = fs.readFileSync(envPath, "utf8");
      const parsed: Record<string, string> = {};

      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const separatorIdx = line.indexOf("=");
        if (separatorIdx <= 0) continue;

        const key = line.slice(0, separatorIdx).trim();
        const rawValue = line.slice(separatorIdx + 1).trim();
        const unquoted = rawValue.replace(/^['"]|['"]$/g, "");
        if (key) {
          parsed[key] = unquoted;
        }
      }

      return parsed;
    } catch {
      continue;
    }
  }

  return {};
}

export function resolveAiProviderConfig(): AiProviderConfig {
  const envGemKey = process.env.GEMINI_API_KEY?.trim();
  const envGroqKey = process.env.GROQ_API_KEY?.trim();
  const envModel = process.env.GEMINI_MODEL?.trim();

  if (envGemKey) {
    return {
      geminiApiKey: envGemKey,
      groqApiKey: envGroqKey ?? "",
      preferredGeminiModel: envModel ?? "",
    };
  }

  const fileFallback = readEnvLocalFallback();

  return {
    geminiApiKey: (envGemKey || fileFallback.GEMINI_API_KEY || "").trim(),
    groqApiKey: (envGroqKey || fileFallback.GROQ_API_KEY || "").trim(),
    preferredGeminiModel: (envModel || fileFallback.GEMINI_MODEL || "").trim(),
  };
}
