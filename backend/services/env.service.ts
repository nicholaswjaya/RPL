import fs from "node:fs";
import path from "node:path";

export interface AiProviderConfig {
  geminiApiKey: string;
  geminiApiKeys: string[];
  groqApiKey: string;
  preferredGeminiModel: string;
}

export function parseGeminiApiKeys(
  multiKeysRaw?: string,
  singleKeyRaw?: string
): string[] {
  const keys: string[] = [];

  if (multiKeysRaw) {
    for (const part of multiKeysRaw.split(",")) {
      const cleaned = part.trim().replace(/^['"]|['"]$/g, "").trim();
      if (cleaned && !keys.includes(cleaned)) {
        keys.push(cleaned);
      }
    }
  }

  if (keys.length === 0 && singleKeyRaw) {
    const cleanedSingle = singleKeyRaw.trim().replace(/^['"]|['"]$/g, "").trim();
    if (cleanedSingle) {
      keys.push(cleanedSingle);
    }
  }

  return keys;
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
  const envMultiKeys = process.env.GEMINI_API_KEYS;
  const envSingleKey = process.env.GEMINI_API_KEY;
  const envGroqKey = process.env.GROQ_API_KEY?.trim();
  const envModel = process.env.GEMINI_MODEL?.trim();

  const resolvedEnvKeys = parseGeminiApiKeys(envMultiKeys, envSingleKey);
  if (resolvedEnvKeys.length > 0) {
    return {
      geminiApiKey: resolvedEnvKeys[0],
      geminiApiKeys: resolvedEnvKeys,
      groqApiKey: envGroqKey ?? "",
      preferredGeminiModel: envModel ?? "",
    };
  }

  const fileFallback = readEnvLocalFallback();
  const fallbackKeys = parseGeminiApiKeys(
    fileFallback.GEMINI_API_KEYS,
    fileFallback.GEMINI_API_KEY
  );

  return {
    geminiApiKey: fallbackKeys[0] ?? "",
    geminiApiKeys: fallbackKeys,
    groqApiKey: (envGroqKey || fileFallback.GROQ_API_KEY || "").trim(),
    preferredGeminiModel: (envModel || fileFallback.GEMINI_MODEL || "").trim(),
  };
}
