import { GoogleGenAI } from "@google/genai";

export interface AiReplyResult {
  text: string;
  provider: "gemini" | "groq" | "openrouter" | "deterministic";
  softQuotaWarning?: string;
}

export interface CielPromptOptions {
  prompt: string;
  systemInstruction?: string;
  byokGeminiKey?: string | null;
  imageBase64?: string | null;
  imageMimeType?: string | null;
}

const DEFAULT_SYSTEM =
  "Kamu adalah Ciel, asisten personal OS tsundere-nurturing (bergaya karakter anime berkacamata, hangat tapi tegas menjaga kesehatan & konsistensi). Jawab ringkas dalam Bahasa Indonesia, berbasis fakta TKPI/kesehatan, teks saja (tanpa klaim fitur suara/Notion).";

function isQuotaOrRateLimit(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg);
}

/**
 * Multi-provider free-tier router for live PWA/Bot:
 * Primary: Gemini API Free (BYOK or server key, Teks + Vision)
 * Fallback on 429: Groq Free -> OpenRouter :free
 */
export async function generateCielText(
  opts: CielPromptOptions
): Promise<AiReplyResult> {
  const geminiKey = (opts.byokGeminiKey || process.env.GEMINI_API_KEY || "").trim();
  const sys = opts.systemInstruction || DEFAULT_SYSTEM;
  let quotaHit = false;

  if (geminiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const model = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();
      const contents =
        opts.imageBase64 && opts.imageMimeType
          ? [
              {
                role: "user",
                parts: [
                  { text: opts.prompt },
                  {
                    inlineData: {
                      data: opts.imageBase64,
                      mimeType: opts.imageMimeType,
                    },
                  },
                ],
              },
            ]
          : opts.prompt;

      const response = await ai.models.generateContent({
        model,
        contents,
        config: { systemInstruction: sys, temperature: 0.45 },
      });
      const text = (response.text || "").trim();
      if (text) {
        return { text, provider: "gemini" };
      }
    } catch (err) {
      if (isQuotaOrRateLimit(err)) {
        quotaHit = true;
      } else {
        console.warn("[Ciel AI Gemini Error]", err);
      }
    }
  }

  const groqKey = (process.env.GROQ_API_KEY || "").trim();
  if (groqKey) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
          messages: [
            { role: "system", content: sys },
            { role: "user", content: opts.prompt },
          ],
          temperature: 0.4,
          max_tokens: 450,
        }),
        signal: AbortSignal.timeout(9000),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = json.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            text,
            provider: "groq",
            softQuotaWarning: quotaHit
              ? "Kuota Gemini Free lagi padat — dialihkan otomatis ke Groq Free."
              : undefined,
          };
        }
      } else if (res.status === 429) {
        quotaHit = true;
      }
    } catch (err) {
      console.warn("[Ciel AI Groq Error]", err);
    }
  }

  const openRouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (openRouterKey) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openRouterKey}`,
        },
        body: JSON.stringify({
          model:
            process.env.OPENROUTER_MODEL || "google/gemini-2.0-flash-exp:free",
          messages: [
            { role: "system", content: sys },
            { role: "user", content: opts.prompt },
          ],
          max_tokens: 450,
        }),
        signal: AbortSignal.timeout(9000),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = json.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            text,
            provider: "openrouter",
            softQuotaWarning: quotaHit
              ? "Kuota Gemini/Groq sedang penuh — memakai OpenRouter (:free)."
              : undefined,
          };
        }
      }
    } catch (err) {
      console.warn("[Ciel AI OpenRouter Error]", err);
    }
  }

  return {
    text: quotaHit
      ? "Kuota AI gratis hari ini lagi penuh. Pakai tombol 1-tap, preset Saved Meals (0 token), atau pasang BYOK Gemini Key di /settings ya."
      : "Mode hemat / offline aktif: input dicatat deterministik tanpa memakai kuota AI.",
    provider: "deterministic",
    softQuotaWarning: quotaHit
      ? "Soft quota warning: Gemini Free mencapai limit harian."
      : undefined,
  };
}
