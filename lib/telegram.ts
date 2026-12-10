import type { ChatTopic } from "./types";

const BOT_API_BASE = "https://api.telegram.org";

export function getTelegramBotToken(): string {
  return (process.env.TELEGRAM_BOT_TOKEN || "").trim();
}

export function getTopicThreadMap(): Record<ChatTopic, number | undefined> {
  const num = (val?: string) => {
    const parsed = Number(val);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
  };
  return {
    briefing: num(process.env.TELEGRAM_TOPIC_BRIEFING),
    health: num(process.env.TELEGRAM_TOPIC_HEALTH),
    finance: num(process.env.TELEGRAM_TOPIC_FINANCE),
    learn: num(process.env.TELEGRAM_TOPIC_LEARN),
    general: num(process.env.TELEGRAM_TOPIC_GENERAL),
  };
}

export function resolveTopicFromThreadId(threadId?: number | null): ChatTopic {
  if (!threadId) return "general";
  const map = getTopicThreadMap();
  for (const [topic, id] of Object.entries(map)) {
    if (id === threadId) return topic as ChatTopic;
  }
  return "general";
}

export async function sendTelegramMessage(params: {
  chatId: string | number;
  text: string;
  messageThreadId?: number;
  replyMarkup?: unknown;
}): Promise<{ ok: boolean; messageId?: number }> {
  const token = getTelegramBotToken();
  if (!token) return { ok: false };

  const payload: Record<string, unknown> = {
    chat_id: params.chatId,
    text: params.text,
  };
  if (params.messageThreadId) {
    payload.message_thread_id = params.messageThreadId;
  }
  if (params.replyMarkup) {
    payload.reply_markup = params.replyMarkup;
  }

  try {
    const res = await fetch(`${BOT_API_BASE}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return { ok: false };
    const json = (await res.json()) as {
      ok?: boolean;
      result?: { message_id?: number };
    };
    return { ok: Boolean(json.ok), messageId: json.result?.message_id };
  } catch {
    return { ok: false };
  }
}

export async function answerCallbackQuery(
  callbackQueryId: string,
  text?: string
): Promise<void> {
  const token = getTelegramBotToken();
  if (!token) return;
  await fetch(`${BOT_API_BASE}/bot${token}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ callback_query_id: callbackQueryId, text }),
    signal: AbortSignal.timeout(4000),
  }).catch(() => {});
}

/** Forward #finance payload to running Diablo app endpoint during Fase 1-2. */
export async function forwardFinanceToDiablo(params: {
  userId: string;
  text: string;
  telegramFileId?: string;
}): Promise<{ forwarded: boolean; reply?: string }> {
  const endpoint = (process.env.DIABLO_API_URL || "").trim();
  if (!endpoint) {
    return {
      forwarded: false,
      reply:
        "Diablo bridge belum di-set (DIABLO_API_URL kosong). Transaksi dicatat di log mirror #finance.",
    };
  }
  try {
    const res = await fetch(`${endpoint.replace(/\/$/, "")}/api/diablo`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.DIABLO_INTERNAL_SECRET
          ? { "x-ciel-bridge-secret": process.env.DIABLO_INTERNAL_SECRET }
          : {}),
      },
      body: JSON.stringify({
        userId: params.userId,
        message: params.text,
        source: "ciel_bridge",
        telegramFileId: params.telegramFileId || "",
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return { forwarded: false };
    }
    const json = (await res.json()) as { reply?: string; message?: string };
    return { forwarded: true, reply: json.reply || json.message };
  } catch {
    return { forwarded: false };
  }
}

export function buildBriefingInlineKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: "+1 Btg Rokok", callback_data: "habit:smoking:+1" },
        { text: "v BAB Bersih", callback_data: "habit:bab:clean" },
      ],
      [
        { text: "v Scroll <30m", callback_data: "habit:scroll:clean" },
        { text: "Tidur Tepat", callback_data: "habit:sleep:clean" },
      ],
      [{ text: "/craving (3m SOS)", callback_data: "habit:craving:start" }],
    ],
  };
}
