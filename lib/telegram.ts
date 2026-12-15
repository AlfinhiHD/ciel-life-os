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

async function postTelegramSendMessage(
  token: string,
  payload: Record<string, unknown>,
  timeoutMs = 6000
): Promise<
  | { ok: true; messageId?: number }
  | {
      ok: false;
      retryable: boolean;
      status?: number;
      description?: string;
      retryAfterSec?: number;
    }
> {
  try {
    const res = await fetch(`${BOT_API_BASE}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      result?: { message_id?: number };
      description?: string;
      parameters?: { retry_after?: number };
    } | null;

    if (res.ok && json?.ok) {
      return { ok: true, messageId: json.result?.message_id };
    }

    const status = res.status;
    return {
      ok: false,
      retryable: status === 429 || status >= 500,
      status,
      description: json?.description || `HTTP ${status}`,
      retryAfterSec: json?.parameters?.retry_after,
    };
  } catch (err) {
    const msg =
      err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    return { ok: false, retryable: true, description: msg };
  }
}

async function sendWithRetry(
  token: string,
  payload: Record<string, unknown>,
  maxAttempts = 3
) {
  let last: Awaited<ReturnType<typeof postTelegramSendMessage>> = {
    ok: false,
    retryable: false,
    description: "No attempts executed",
  };
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    last = await postTelegramSendMessage(token, payload);
    if (last.ok) return last;
    if (!last.retryable || attempt === maxAttempts) break;
    const delayMs = last.retryAfterSec
      ? Math.min(3000, last.retryAfterSec * 1000)
      : 350 * attempt;
    console.warn(
      `[Telegram sendMessage] attempt ${attempt} failed (${last.description}), retrying in ${delayMs}ms`
    );
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return last;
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

  const basePayload: Record<string, unknown> = {
    chat_id: params.chatId,
    text: params.text,
  };
  if (params.messageThreadId) {
    basePayload.message_thread_id = params.messageThreadId;
  }
  if (params.replyMarkup) {
    basePayload.reply_markup = params.replyMarkup;
  }

  const primaryPayload = params.parseMode
    ? { ...basePayload, parse_mode: params.parseMode }
    : basePayload;

  const first = await sendWithRetry(token, primaryPayload, 3);
  if (first.ok) return first;

  // Retry without parse_mode in case text contains unbalanced Markdown/HTML tokens.
  if (params.parseMode && first.status === 400) {
    const plainPayload: Record<string, unknown> = {
      ...basePayload,
      text: params.text.replace(/[*_`]/g, ""),
    };
    const second = await sendWithRetry(token, plainPayload, 2);
    if (second.ok) return second;

    // Last resort: drop reply_markup if Telegram rejected the inline keyboard.
    if (params.replyMarkup && second.status === 400) {
      const { reply_markup: _omit, ...textOnlyPayload } = plainPayload;
      void _omit;
      const third = await sendWithRetry(token, textOnlyPayload, 2);
      if (third.ok) {
        console.warn(
          `[Telegram sendMessage] sent without reply_markup after 400 (${second.description})`
        );
        return third;
      }
      console.error("[Telegram sendMessage] failed after fallbacks:", {
        chatId: params.chatId,
        threadId: params.messageThreadId,
        error: third.description,
      });
      return { ok: false };
    }

    console.error("[Telegram sendMessage] failed after plain retry:", {
      chatId: params.chatId,
      threadId: params.messageThreadId,
      error: second.description,
    });
    return { ok: false };
  }

  // Also fallback without reply_markup if non-parseMode call got 400.
  if (!params.parseMode && params.replyMarkup && first.status === 400) {
    const { reply_markup: _omit, ...textOnlyPayload } = basePayload;
    void _omit;
    const second = await sendWithRetry(token, textOnlyPayload, 2);
    if (second.ok) return second;
  }

  console.error("[Telegram sendMessage] failed:", {
    chatId: params.chatId,
    threadId: params.messageThreadId,
    status: first.status,
    error: first.description,
  });
  return { ok: false };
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
