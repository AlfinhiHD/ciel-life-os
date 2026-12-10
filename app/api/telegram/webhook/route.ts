import { NextRequest, NextResponse } from "next/server";
import {
  createMagicLoginToken,
  isAllowedTelegramUser,
  resolveAppUrl,
} from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import { generateCielText } from "@/lib/ai/provider";
import { matchTkpiPreset, parseAiFoodScanJson } from "@/lib/nutrition";
import {
  addSavedMealFromFood,
  ensureUserExists,
  getDashboardSnapshot,
  halveFoodLog,
  insertChatMessage,
  insertFoodLog,
  recordHabitCheckin,
} from "@/lib/store";
import {
  answerCallbackQuery,
  forwardFinanceToDiablo,
  getTelegramBotToken,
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

async function downloadTelegramPhotoBase64(
  fileId: string
): Promise<{ base64: string; mimeType: string } | null> {
  const token = getTelegramBotToken();
  if (!token || !fileId) return null;
  try {
    const metaRes = await fetch(
      `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`,
      { signal: AbortSignal.timeout(5000) }
    );
    const meta = (await metaRes.json()) as {
      ok?: boolean;
      result?: { file_path?: string };
    };
    const filePath = meta.result?.file_path;
    if (!meta.ok || !filePath) return null;
    const fileRes = await fetch(
      `https://api.telegram.org/file/bot${token}/${filePath}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!fileRes.ok) return null;
    const arrBuf = await fileRes.arrayBuffer();
    return {
      base64: Buffer.from(arrBuf).toString("base64"),
      mimeType: fileRes.headers.get("content-type") || "image/jpeg",
    };
  } catch {
    return null;
  }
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

  // Handle inline check-in & food callbacks (#briefing / #health 1-tap sync)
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
      const actionMap: Record<
        string,
        Parameters<typeof recordHabitCheckin>[0]["action"]
      > = {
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
        return NextResponse.json({ ok: true });
      }
    }

    if (parts[0] === "food" && parts[2] && isNeonConfigured()) {
      if (parts[1] === "half") {
        await halveFoodLog(uid, parts[2]);
        await answerCallbackQuery(cq.id, "Porsi dikoreksi jadi 1/2 porsi!");
        return NextResponse.json({ ok: true });
      }
      if (parts[1] === "fav") {
        await addSavedMealFromFood(uid, parts[2]);
        await answerCallbackQuery(cq.id, "Disimpan ke Saved Meals (0 token)!");
        return NextResponse.json({ ok: true });
      }
    }

    await answerCallbackQuery(cq.id, "OK");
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

  // /id (0 token)
  if (text.startsWith("/id")) {
    await sendTelegramMessage({
      chatId: msg.chat.id,
      messageThreadId: msg.message_thread_id,
      text: `User ID: ${userId}\nChat ID: ${msg.chat.id}\nThread ID: ${msg.message_thread_id ?? "(General)"}`,
    });
    return NextResponse.json({ ok: true });
  }

  // /login magic link command
  if (text.startsWith("/login")) {
    if (!isNeonConfigured()) {
      await sendTelegramMessage({
        chatId: msg.chat.id,
        messageThreadId: msg.message_thread_id,
        text: "Database belum terhubung di environment. Aktifkan Neon DATABASE_URL dahulu.",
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

  // /rekap (0 token AI summary)
  if (text.startsWith("/rekap")) {
    const snap = await getDashboardSnapshot(userId, !isNeonConfigured());
    const netText =
      snap.calories.netDelta <= 0
        ? `Defisit ${snap.calories.netDelta} kcal`
        : `Surplus +${snap.calories.netDelta} kcal`;
    await sendTelegramMessage({
      chatId: msg.chat.id,
      messageThreadId: msg.message_thread_id,
      text: `Rekap Hari Ini (0 Token):\n• Kalori Masuk: ${snap.calories.caloriesIn} / Base ${snap.calories.baselineTdee} kcal (${netText})\n• Protein: ${snap.calories.proteinG}/${snap.calories.proteinTargetG}g\n• Rokok: ${snap.habits.smokingToday}/${snap.habits.smokingQuota} btg\n• Jatah Kas Diablo: Rp ${snap.finance.safeToSpendDaily.toLocaleString("id-ID")}`,
    });
    return NextResponse.json({ ok: true });
  }

  // /jadwal (0 token Sholat + Learn due + Agenda summary)
  if (text.startsWith("/jadwal")) {
    const snap = await getDashboardSnapshot(userId, !isNeonConfigured());
    const prayers = snap.habits.prayers
      .map((p) => `${p.shortLabel} ${p.hhmm}${p.checkedIn ? "✓" : ""}`)
      .join(" | ");
    const nextLearn = snap.learnSummary[0];
    const nextAgenda = snap.agendas[0];
    await sendTelegramMessage({
      chatId: msg.chat.id,
      messageThreadId: msg.message_thread_id,
      text: `Jadwal Hari Ini (0 Token):\n• Sholat: ${prayers}\n• Belajar Terdekat: ${nextLearn ? `${nextLearn.title} (Due ${nextLearn.dueDate})` : "-"}\n• Agenda: ${nextAgenda ? `[${nextAgenda.tag}] ${nextAgenda.title}` : "-"}`,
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
  let replyMarkup: unknown;
  const tkpi = !largestPhoto && text ? matchTkpiPreset(text) : null;

  if (topic === "finance") {
    const bridged = await forwardFinanceToDiablo({
      userId,
      text,
      telegramFileId: largestPhoto,
    });
    reply =
      bridged.reply ||
      "Transaksi di #finance sudah diteruskan ke antrean Diablo.";
  } else if (largestPhoto && (topic === "health" || topic === "general")) {
    const imgData = await downloadTelegramPhotoBase64(largestPhoto);
    const ai = await generateCielText({
      prompt: `Analisis foto makanan Indonesia/label kemasan sesuai TKPI Kemenkes.${
        text ? ` Catatan user: "${text}".` : ""
      } Balas HANYA JSON: {"title":"nama","grams":300,"calories":500,"proteinG":30,"carbsG":55,"fatG":14,"fiberG":5,"hiddenCalorieQuestion":"maks 1 pertanyaan santan/minyak/gula atau kosong"}`,
      imageBase64: imgData?.base64 || null,
      imageMimeType: imgData?.mimeType || "image/jpeg",
    });
    const parsed = parseAiFoodScanJson(ai.text);
    if (parsed) {
      let foodId = "";
      if (isNeonConfigured()) {
        const saved = await insertFoodLog({
          userId,
          mealSlot: "lunch",
          title: parsed.title,
          grams: parsed.grams,
          calories: parsed.calories,
          proteinG: parsed.proteinG,
          carbsG: parsed.carbsG,
          fatG: parsed.fatG,
          fiberG: parsed.fiberG,
          telegramFileId: largestPhoto,
          source: "telegram_vision",
        });
        foodId = saved.id;
      }
      reply = `Scan Foto TKPI:\n${parsed.title} (~${parsed.grams}g)\n• ${parsed.calories} kcal · Protein ${parsed.proteinG}g · Karbo ${parsed.carbsG}g · Lemak ${parsed.fatG}g${
        parsed.hiddenCalorieQuestion ? `\n\n${parsed.hiddenCalorieQuestion}` : ""
      }`;
      if (foodId) {
        replyMarkup = {
          inline_keyboard: [
            [
              { text: "Ubah Jadi 1/2 Porsi", callback_data: `food:half:${foodId}` },
              { text: "Simpan Saved Meal", callback_data: `food:fav:${foodId}` },
            ],
          ],
        };
      }
    } else {
      reply = ai.text;
    }
  } else if (tkpi && (topic === "health" || topic === "general")) {
    let foodId = "";
    if (isNeonConfigured()) {
      const saved = await insertFoodLog({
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
      foodId = saved.id;
    }
    reply = `${tkpi.title}: ${tkpi.calories} kcal (Protein ${tkpi.proteinG}g · TKPI). Tersimpan!${
      tkpi.hiddenCalorieQuestion ? `\n${tkpi.hiddenCalorieQuestion}` : ""
    }`;
    if (foodId) {
      replyMarkup = {
        inline_keyboard: [
          [{ text: "Koreksi 1/2 Porsi", callback_data: `food:half:${foodId}` }],
        ],
      };
    }
  } else {
    const ai = await generateCielText({
      prompt: `[Telegram #${topic}] ${text || "User mengirim pesan ke Ciel"}`,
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
    replyMarkup,
  });

  return NextResponse.json({ ok: true });
}
