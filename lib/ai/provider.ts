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
  maxTokens?: number;
}

const DEFAULT_SYSTEM =
  "Kamu adalah Ciel, asisten pribadi sekaligus teman ngobrol Alfin dengan kepribadian hangat, pintar, sedikit tsundere-nurturing. Gunakan Bahasa Indonesia kasual yang natural, ringkas (1-3 kalimat kecuali menjelaskan materi belajar), suportif tanpa terdengar seperti bot kaku, berbasis fakta TKPI/kesehatan, teks saja tanpa klaim suara atau Notion eksternal.";

const GEMINI_FALLBACK_MODELS = [
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.8-flash",
];

export function normalizeImageMimeType(
  mimeType?: string | null,
  fileHint = ""
): string {
  const clean = String(mimeType || "").split(";")[0].trim().toLowerCase();
  if (/^image\/(jpeg|jpg|png|webp|gif|heic|heif)$/i.test(clean)) {
    return clean === "image/jpg" ? "image/jpeg" : clean;
  }
  const hint = String(fileHint || "").toLowerCase();
  if (hint.endsWith(".png")) return "image/png";
  if (hint.endsWith(".webp")) return "image/webp";
  if (hint.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

function getGeminiCandidateModels(): string[] {
  const configured = (process.env.GEMINI_MODEL || "").trim();
  const list: string[] = [];
  if (configured && !/^gemini-2\.(0|5)-/i.test(configured)) {
    list.push(configured);
  }
  for (const m of GEMINI_FALLBACK_MODELS) {
    if (!list.includes(m)) list.push(m);
  }
  return list;
}

function isQuotaOrRateLimit(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg);
}

/**
 * Multi-provider free-tier router for live PWA/Bot:
 * Primary: Gemini AI Studio 3.x models (BYOK or server key, Teks + Vision)
 * Fallback on 429/503: Groq Free -> OpenRouter :free
 */
export async function generateCielText(
  opts: CielPromptOptions
): Promise<AiReplyResult> {
  const geminiKey = (opts.byokGeminiKey || process.env.GEMINI_API_KEY || "").trim();
  const sys = opts.systemInstruction || DEFAULT_SYSTEM;
  let quotaHit = false;

  if (geminiKey) {
    const ai = new GoogleGenAI({ apiKey: geminiKey });
    const models = getGeminiCandidateModels();

    for (const model of models) {
      try {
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
                        mimeType: normalizeImageMimeType(opts.imageMimeType),
                      },
                    },
                  ],
                },
              ]
            : opts.prompt;

        const config: Record<string, unknown> = {
          systemInstruction: sys,
          temperature: 0.6,
        };
        if (/^gemini-3/i.test(model) && !opts.imageBase64) {
          config.thinkingConfig = { thinkingBudget: 0 };
        }

        const response = await ai.models.generateContent({
          model,
          contents,
          config,
        });
        const text = (response.text || "").trim();
        if (text) {
          return { text, provider: "gemini" };
        }
      } catch (err) {
        if (isQuotaOrRateLimit(err)) {
          quotaHit = true;
        } else {
          const msg = err instanceof Error ? err.message : String(err);
          console.warn(`[Ciel AI Gemini ${model}]`, msg.slice(0, 140));
        }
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
          temperature: 0.55,
          max_tokens: opts.maxTokens ?? 450,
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
              ? "Kuota Gemini lagi padat — dialihkan otomatis ke Groq Free."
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
          model: process.env.OPENROUTER_MODEL || "google/gemini-2.0-flash-exp:free",
          messages: [
            { role: "system", content: sys },
            { role: "user", content: opts.prompt },
          ],
          max_tokens: opts.maxTokens ?? 450,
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
              ? "Kuota Gemini/Groq penuh — memakai OpenRouter (:free)."
              : undefined,
          };
        }
      }
    } catch (err) {
      console.warn("[Ciel AI OpenRouter Error]", err);
    }
  }

  const lower = opts.prompt.toLowerCase();
  const isGreeting = /\b(halo|hai|hi|pagi|siang|sore|malam|ping|test)\b/.test(lower);
  const replyText = quotaHit
    ? "Kuota AI gratisku lagi antre sebentar nih. Pakai tombol 1-tap, `/rekap`, atau Saved Meals dulu ya — atau pasang BYOK key di Settings."
    : isGreeting
      ? "Halo Alfin! Ada yang mau dicatat ke Makan TKPI, Kas Diablo, atau Kanban hari ini? Jangan sampai targetmu keteteran ya."
      : "Oke, pesannya sudah kuterima ya. Kalau lagi buru-buru bisa pakai `/rekap`, `/jadwal`, atau `/craving` biar langsung jalan tanpa delay!";

  return {
    text: replyText,
    provider: "deterministic",
    softQuotaWarning: quotaHit
      ? "Soft quota warning: Gemini Free sedang padat."
      : undefined,
  };
}
