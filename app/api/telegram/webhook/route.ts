import { NextRequest, NextResponse } from "next/server";
import {
  createMagicLoginToken,
  isAllowedTelegramUser,
  resolveAppUrl,
} from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import { generateCielText } from "@/lib/ai/provider";
import { matchTkpiPreset } from "@/lib/nutrition";
import {
  ensureUserExists,
  insertChatMessage,
  insertFoodLog,
  recordHabitCheckin,
} from "@/lib/store";
import {
  answerCallbackQuery,
  forwardFinanceToDiablo,
  resolveTopicFromThreadId,
  sendTelegramMessage,
} from "@/lib/telegram";

interface TelegramUpdate {
  message?: {
    message_id: number;
    message_thread_id?: number;
    chat: { id: number; type: string };
    from?: { id: number; username?: string; first_name?: string };
    text?: string;
    caption?: string;
    photo?: Array<{ file_id: string }>;
  };
  callback_query?: {
    id: string;
    from: { id: number; username?: string };
    message?: { chat: { id: number }; message_thread_id?: number };
    data?: string;
  };
}

export async function POST(req: NextRequest) {
  const expectedSecret = (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();
  if (expectedSecret) {
    const got = req.headers.get("x-telegram-bot-api-secret-token") || "";
    if (got !== expectedSecret) {
      return NextResponse.json({ error: "Invalid secret" }, { status: 403 });
    }
  }

  const update = (await req.json().catch(() => ({}))) as TelegramUpdate;

  // Handle inline check-in callbacks (#briefing 1-tap sync)
  if (update.callback_query) {
    const cq = update.callback_query;
    const uid = String(cq.from.id);
    if (!isAllowedTelegramUser(uid)) {
      await answerCallbackQuery(cq.id, "Akun Telegram tidak diizinkan.");
      return NextResponse.json({ ok: true });
    }

    const parts = (cq.data || "").split(":");
    if (parts[0] === "habit" && isNeonConfigured()) {
      await ensureUserExists({ userId: uid, username: cq.from.username });
      const actionMap: Record<string, Parameters<typeof recordHabitCheckin>[0]["action"]> = {
        smoking: "smoking_plus",
        bab: "bab_clean",
        scroll: "scroll_clean",
        sleep: "sleep_clean",
        craving: "craving",
      };
      const act = actionMap[parts[1]];
      if (act) {
        await recordHabitCheckin({ userId: uid, action: act, source: "telegram" });
        await answerCallbackQuery(cq.id, `Tercatat: ${parts[1]}!`);
      }
    } else {
      await answerCallbackQuery(cq.id, "OK");
    }
    return NextResponse.json({ ok: true });
  }

  const msg = update.message;
  if (!msg?.from) {
    return NextResponse.json({ ok: true });
  }

  const userId = String(msg.from.id);
  if (!isAllowedTelegramUser(userId)) {
    return NextResponse.json({ ok: true });
  }

  const text = (msg.text || msg.caption || "").trim();
  const topic = resolveTopicFromThreadId(msg.message_thread_id);
  const largestPhoto = msg.photo?.length
    ? msg.photo[msg.photo.length - 1].file_id
    : "";

  if (isNeonConfigured()) {
    await ensureUserExists({
      userId,
      username: msg.from.username,
      displayName: msg.from.first_name,
    });
  }

  // /login magic link command
  if (text.startsWith("/login")) {
    if (!isNeonConfigured()) {
      await sendTelegramMessage({
        chatId: msg.chat.id,
        messageThreadId: msg.message_thread_id,
        text: "Database belum terhubung di environment Vercel. Aktifkan Neon DATABASE_URL dahulu.",
      });
      return NextResponse.json({ ok: true });
    }
    const { token, code6 } = await createMagicLoginToken(userId, 10);
    const loginUrl = `${resolveAppUrl()}/login?token=${encodeURIComponent(token)}`;
    await sendTelegramMessage({
      chatId: msg.chat.id,
      messageThreadId: msg.message_thread_id,
      text: `Masuk ke Ciel Life OS:\n${loginUrl}\n\nAtau masukkan kode 6-digit: ${code6} (berlaku 10 menit).`,
    });
    return NextResponse.json({ ok: true });
  }

  // /craving SOS distraction timer
  if (text.startsWith("/craving")) {
    if (isNeonConfigured()) {
      await recordHabitCheckin({ userId, action: "craving", source: "telegram" });
    }
    await sendTelegramMessage({
      chatId: msg.chat.id,
      messageThreadId: msg.message_thread_id,
      text: "Tahan 3 menit dulu! Tarik napas 4 detik, tahan 4 detik, hembuskan 6 detik. Minum air dingin sekarang — dorongan nikotin cuma memuncak sebentar.",
    });
    return NextResponse.json({ ok: true });
  }

  if (isNeonConfigured()) {
    await insertChatMessage({
      userId,
      topic,
      sender: "user",
      source: "telegram",
      body: text || "[Foto makanan/struk]",
      telegramMessageId: msg.message_id,
      telegramThreadId: msg.message_thread_id,
      telegramFileId: largestPhoto,
    });
  }

  let reply = "";
  const tkpi = matchTkpiPreset(text);
  if (topic === "finance") {
    const bridged = await forwardFinanceToDiablo({
      userId,
      text,
      telegramFileId: largestPhoto,
    });
    reply =
      bridged.reply ||
      "Transaksi di #finance sudah diteruskan ke antrean Diablo.";
  } else if (tkpi && (topic === "health" || topic === "general")) {
    if (isNeonConfigured()) {
      await insertFoodLog({
        userId,
        mealSlot: "lunch",
        title: tkpi.title,
        grams: tkpi.grams,
        calories: tkpi.calories,
        proteinG: tkpi.proteinG,
        carbsG: tkpi.carbsG,
        fatG: tkpi.fatG,
        fiberG: tkpi.fiberG,
        telegramFileId: largestPhoto,
        source: "telegram",
      });
    }
    reply = `${tkpi.title}: ${tkpi.calories} kcal (Protein ${tkpi.proteinG}g · TKPI). Tersimpan!${
      tkpi.hiddenCalorieQuestion ? `\n${tkpi.hiddenCalorieQuestion}` : ""
    }`;
  } else {
    const ai = await generateCielText({
      prompt: `[Telegram #${topic}] ${text || "User mengirim foto ke Ciel"}`,
    });
    reply = ai.text;
  }

  if (isNeonConfigured()) {
    await insertChatMessage({
      userId,
      topic,
      sender: "ciel",
      source: "telegram",
      body: reply,
    });
  }

  await sendTelegramMessage({
    chatId: msg.chat.id,
    messageThreadId: msg.message_thread_id,
    text: reply,
  });

  return NextResponse.json({ ok: true });
}
