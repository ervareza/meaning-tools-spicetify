/**
 * Translation Service using MyMemory API
 * Free, no API key required (1000 words/day, up to 50K with email).
 * Chunks large text to stay within the 500-char limit per request.
 */

import { loadSettings } from "../settings";

const MYMEMORY_API = "https://api.mymemory.translated.net/get";

/**
 * Translate a single chunk (max ~500 chars) via MyMemory
 */
async function translateChunk(
  text: string,
  from: string,
  to: string
): Promise<string> {
  const { corsProxyUrl } = loadSettings();
  const base = corsProxyUrl.replace(/\/+$/, "");

  const params = new URLSearchParams({
    q: text,
    langpair: `${from}|${to}`,
  });

  const targetUrl = `${MYMEMORY_API}?${params.toString()}`;

  // Try direct fetch first
  try {
    const directResp = await fetch(targetUrl);

    // Rate limited — stop immediately, don't try proxy
    if (directResp.status === 429) {
      throw new Error("TRANSLATION_LIMIT");
    }

    if (directResp.ok) {
      const data = await directResp.json();

      // Check for MyMemory quota warning in response body
      const translatedText = data.responseData?.translatedText || "";
      if (
        data.responseStatus === 429 ||
        translatedText.toLowerCase().includes("mymemory warning") ||
        translatedText.toLowerCase().includes("limit")
      ) {
        throw new Error("TRANSLATION_LIMIT");
      }

      if (translatedText) {
        return translatedText;
      }
    }
  } catch (err: any) {
    // Re-throw TRANSLATION_LIMIT
    if (err?.message === "TRANSLATION_LIMIT") throw err;
    // Otherwise CORS blocked, try proxy
  }

  // Proxy fallback
  let url: string;
  if (base.includes("corsproxy.io")) {
    url = `${base}/?url=${encodeURIComponent(targetUrl)}`;
  } else if (base.includes("allorigins")) {
    url = `${base}/raw?url=${encodeURIComponent(targetUrl)}`;
  } else {
    url = `${base}/${targetUrl}`;
  }

  const resp = await fetch(url);

  if (resp.status === 429 || resp.status === 403) {
    throw new Error("TRANSLATION_LIMIT");
  }

  if (!resp.ok) {
    throw new Error(`TRANSLATION_HTTP_${resp.status}`);
  }

  const data = await resp.json();

  // Check for quota exceeded
  if (
    data.responseStatus === 429 ||
    (data.responseData?.translatedText || "")
      .toLowerCase()
      .includes("mymemory warning")
  ) {
    throw new Error("TRANSLATION_LIMIT");
  }

  return data.responseData?.translatedText || text;
}

/**
 * Split text into chunks of ~500 chars, respecting sentence boundaries.
 */
function chunkText(text: string, maxLen = 450): string[] {
  if (text.length <= maxLen) return [text];

  const chunks: string[] = [];
  const sentences = text.split(/(?<=[.!?])\s+/);
  let current = "";

  for (const sentence of sentences) {
    if (current.length + sentence.length + 1 > maxLen) {
      if (current) chunks.push(current.trim());
      // If a single sentence exceeds maxLen, force-split it
      if (sentence.length > maxLen) {
        for (let i = 0; i < sentence.length; i += maxLen) {
          chunks.push(sentence.slice(i, i + maxLen));
        }
        current = "";
      } else {
        current = sentence;
      }
    } else {
      current += (current ? " " : "") + sentence;
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks;
}

/**
 * Translate text from one language to another.
 * If target language is English ('en'), returns original text (Genius content is English).
 * Handles chunking for long texts automatically.
 */
export async function translateText(
  text: string,
  to: string,
  from = "en"
): Promise<{ translated: string; wasTranslated: boolean; limitReached: boolean }> {
  // No translation needed if target is same as source
  if (to === from || to === "en") {
    return { translated: text, wasTranslated: false, limitReached: false };
  }

  if (!text.trim()) {
    return { translated: text, wasTranslated: false, limitReached: false };
  }

  const chunks = chunkText(text);
  const results: string[] = [];
  let limitReached = false;

  for (const chunk of chunks) {
    try {
      const translated = await translateChunk(chunk, from, to);
      results.push(translated);
    } catch (err: any) {
      if (err?.message === "TRANSLATION_LIMIT") {
        limitReached = true;
        // Push original chunk for remaining
        results.push(chunk);
      } else {
        throw err;
      }
    }
  }

  return {
    translated: results.join(" "),
    wasTranslated: !limitReached,
    limitReached,
  };
}
