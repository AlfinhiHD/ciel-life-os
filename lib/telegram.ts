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
  parseMode?: "Markdown" | "HTML";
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
  if (params.parseMode) {
    payload.parse_mode = params.parseMode;
  }

  try {
    const res = await fetch(`${BOT_API_BASE}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok && params.parseMode) {
      // Retry without parse_mode in case user text contains unbalanced Markdown tokens.
      const fallbackPayload: Record<string, unknown> = {
        chat_id: params.chatId,
        text: params.text.replace(/[*_`]/g, ""),
      };
      if (params.messageThreadId) {
        fallbackPayload.message_thread_id = params.messageThreadId;
      }
      if (params.replyMarkup) {
        fallbackPayload.reply_markup = params.replyMarkup;
      }
      const retryRes = await fetch(`${BOT_API_BASE}/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fallbackPayload),
        signal: AbortSignal.timeout(8000),
      });
      if (!retryRes.ok) return { ok: false };
      const retryJson = (await retryRes.json()) as {
        ok?: boolean;
        result?: { message_id?: number };
      };
      return { ok: Boolean(retryJson.ok), messageId: retryJson.result?.message_id };
    }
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

export async function sendTelegramDocument(params: {
  chatId: string | number;
  buffer: Buffer | Uint8Array;
  filename: string;
  caption?: string;
  messageThreadId?: number;
}): Promise<boolean> {
  const token = getTelegramBotToken();
  if (!token || !params.buffer) return false;
  try {
    const form = new FormData();
    form.append("chat_id", String(params.chatId));
    if (params.messageThreadId) {
      form.append("message_thread_id", String(params.messageThreadId));
    }
    if (params.caption) {
      form.append("caption", params.caption);
    }
    const bytes = new Uint8Array(params.buffer);
    form.append(
      "document",
      new Blob([bytes], { type: "application/pdf" }),
      params.filename
    );
    const res = await fetch(`${BOT_API_BASE}/bot${token}/sendDocument`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(12000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function clearInlineKeyboard(
  chatId: string | number,
  messageId?: number
): Promise<void> {
  const token = getTelegramBotToken();
  if (!token || !chatId || !messageId) return;
  await fetch(`${BOT_API_BASE}/bot${token}/editMessageReplyMarkup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      reply_markup: { inline_keyboard: [] },
    }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => {});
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
