import { NextRequest, NextResponse } from "next/server";
import {
  createMagicLoginToken,
  isAllowedTelegramUser,
  resolveAppUrl,
} from "@/lib/auth";
import { generateCielText, normalizeImageMimeType } from "@/lib/ai/provider";
import { isNeonConfigured } from "@/lib/db";
import {
  handleFinanceTelegramCallback,
  handleFinanceTelegramMessage,
  handleFinanceWebMessage,
  hasFinanceOrDebtSignal,
  isFinanceSlashCommand,
} from "@/lib/finance-bot";
import { executeHealthChatMessage } from "@/lib/health-chat";
import { parseAiFoodScanJson } from "@/lib/nutrition";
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
  getTelegramBotToken,
  resolveTopicFromThreadId,
  sendTelegramMessage,
} from "@/lib/telegram";

export const maxDuration = 30;

interface TelegramUpdate {
  message?: {
    message_id: number;
    message_thread_id?: number;
    date?: number;
    chat: { id: number; type: string };
    from?: { id: number; username?: string; first_name?: string; last_name?: string };
    text?: string;
    caption?: string;
    photo?: Array<{ file_id: string }>;
  };
  callback_query?: {
    id: string;
    from: { id: number; username?: string };
    message?: { message_id?: number; chat: { id: number }; message_thread_id?: number };
    data?: string;
  };
}

let commandsSynced = false;
async function ensureBotCommands() {
  if (commandsSynced) return;
  const token = getTelegramBotToken();
  if (!token) return;
  commandsSynced = true;
  await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      commands: [
        { command: "rekap", description: "Rekap kalori, rokok, & status kas" },
        { command: "saldo", description: "Cek saldo semua dompet & surplus" },
        { command: "utang", description: "Cek & kelola utang/piutang" },
        { command: "reminder", description: "Tagihan jatuh tempo & utang macet" },
        { command: "laporan", description: "Laporan cashflow siklus bulanan" },
        { command: "midaudit", description: "Audit Tgl 14, rokok, hemat WANT & PDF" },
        { command: "analisis", description: "Analisis kategori boros & rutin" },
        { command: "gajian", description: "Checklist bagi gaji bulanan" },
        { command: "wishlist", description: "Daftar & beli wishlist" },
        { command: "nabung", description: "Setor tabungan: /nabung <pos> <nominal>" },
        { command: "undo", description: "Batalkan transaksi finance terakhir" },
        { command: "jadwal", description: "Jadwal sholat, due belajar, & agenda" },
        { command: "rokok", description: "List & cek rokok hari ini / kemarin" },
        { command: "craving", description: "Timer distraksi darurat 3 menit" },
        { command: "login", description: "Magic Link masuk Ciel Web" },
        { command: "id", description: "Cek User ID, Chat ID, & Thread ID" },
      ],
    }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => {});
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
      mimeType: normalizeImageMimeType(fileRes.headers.get("content-type"), filePath),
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

  ensureBotCommands().catch(() => {});
  const update = (await req.json().catch(() => ({}))) as TelegramUpdate;

  // Handle inline button callbacks (Health/Habit + Finance)
  if (update.callback_query) {
    const cq = update.callback_query;
    const uid = String(cq.from.id);
    if (!isAllowedTelegramUser(uid)) {
      await answerCallbackQuery(cq.id, "Akun Telegram tidak diizinkan.");
      return NextResponse.json({ ok: true });
    }

    const cbData = cq.data || "";
    if (isNeonConfigured() && cq.message?.chat?.id) {
      await ensureUserExists({ userId: uid, username: cq.from.username });
      const handledFinance = await handleFinanceTelegramCallback({
        callbackId: cq.id,
        data: cbData,
        chatId: cq.message.chat.id,
        messageId: cq.message.message_id,
        threadId: cq.message.message_thread_id,
        userId: uid,
      });
      if (handledFinance) {
        return NextResponse.json({ ok: true });
      }
    }

    const parts = cbData.split(":");
    if (parts[0] === "habit" && isNeonConfigured()) {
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
  if (text.startsWith("/login") || text.startsWith("/app") || text.startsWith("/link")) {
    if (!isNeonConfigured()) {
      await sendTelegramMessage({
        chatId: msg.chat.id,
        messageThreadId: msg.message_thread_id,
        text: "Database belum terhubung di environment. Aktifkan Neon DATABASE_URL dahulu.",
      });
      return NextResponse.json({ ok: true });
    }
    const { token, code6 } = await createMagicLoginToken(userId, 10);
    const nextQuery = topic === "finance" ? "&next=%2Ffinance" : "";
    const loginUrl = `${resolveAppUrl()}/login?token=${encodeURIComponent(token)}${nextQuery}`;
    await sendTelegramMessage({
      chatId: msg.chat.id,
      messageThreadId: msg.message_thread_id,
      text: `Masuk ke Ciel Life OS:\n${loginUrl}\n\nAtau masukkan kode 6-digit: ${code6} (berlaku 10 menit).`,
    });
    return NextResponse.json({ ok: true });
  }

  // /start & /help unified overview
  if (text.startsWith("/start") || text.startsWith("/help")) {
    const appBase = resolveAppUrl();
    let loginBtnUrl = `${appBase}/login`;
    if (isNeonConfigured()) {
      const { token } = await createMagicLoginToken(userId, 10);
      loginBtnUrl = `${appBase}/login?token=${encodeURIComponent(token)}${topic === "finance" ? "&next=%2Ffinance" : ""}`;
    }
    await sendTelegramMessage({
      chatId: msg.chat.id,
      messageThreadId: msg.message_thread_id,
      parseMode: "Markdown",
      text:
        `*Ciel Life OS + Finance Aktif!*\n\n` +
        `• *#health:* kirim foto makanan atau ketik menu untuk scanner TKPI, \`/craving\`, quick reply \`sudah\` / \`+1\` / \`tidur\`.\n` +
        `• *#finance:* catat keluar/masuk (\`kopi 22k bni\`), transfer, utang/piutang, foto struk, \`/saldo\`, \`/utang\`, \`/midaudit\`, \`/laporan\`, \`/gajian\`, \`/wishlist\`, \`/undo\`.\n` +
        `• *#briefing / #general:* \`/rekap\`, \`/jadwal\`, \`/login\`, & cross-log (\`ayam bakar 25k\`).`,
      replyMarkup: {
        inline_keyboard: [[{ text: "🔑 Buka Ciel Web", url: loginBtnUrl }]],
      },
    });
    return NextResponse.json({ ok: true });
  }

  // Route ALL #finance messages & finance slash commands to the full Ciel Finance engine
  // Also run Health log extraction first when a text message contains health actions (skipping duplicate food cross-log)
  if (isNeonConfigured() && (topic === "finance" || isFinanceSlashCommand(text))) {
    const msgTime = msg.date ? new Date(msg.date * 1000) : new Date();
    let healthFoodLogged = false;
    if (text && !isFinanceSlashCommand(text)) {
      const healthRes = await executeHealthChatMessage({
        userId,
        text,
        topic,
        isDemo: false,
        refDate: msgTime,
        source: "telegram",
        allowFinanceTopic: true,
      });
      if (healthRes?.handled && healthRes.loggedCount > 0) {
        healthFoodLogged = healthRes.loggedFoodCount > 0;
        const hMeta: Record<string, unknown> = {
          healthLogged: true,
          healthDate: healthRes.targetIsoDate,
          healthDateLabel: healthRes.targetDateLabel,
          ...(healthRes.foodMeta
            ? {
                title: healthRes.foodMeta.title,
                calories: healthRes.foodMeta.calories,
                proteinG: healthRes.foodMeta.proteinG,
                carbsG: healthRes.foodMeta.carbsG,
                fatG: healthRes.foodMeta.fatG,
                fiberG: healthRes.foodMeta.fiberG,
                foodId: healthRes.primaryFoodId,
                tkpiGrounded: true,
                autoLogged: Boolean(healthRes.primaryFoodId),
              }
            : {}),
        };
        await insertChatMessage({
          userId,
          topic: "health",
          sender: "ciel",
          source: "telegram",
          body: healthRes.replyText,
          metadata: hMeta,
        });
        await sendTelegramMessage({
          chatId: msg.chat.id,
          messageThreadId: msg.message_thread_id,
          text: healthRes.replyText,
        });
      }
    }
    const imgData = largestPhoto ? await downloadTelegramPhotoBase64(largestPhoto) : null;
    await handleFinanceTelegramMessage({
      userId,
      chatId: msg.chat.id,
      messageId: msg.message_id,
      threadId: msg.message_thread_id,
      text,
      firstName: msg.from.first_name,
      lastName: msg.from.last_name,
      username: msg.from.username,
      photoBase64: imgData?.base64 || null,
      photoMimeType: imgData?.mimeType || "image/jpeg",
      photoFileId: largestPhoto,
      messageTime: msgTime,
      skipFoodCrossLog: healthFoodLogged,
    });
    return NextResponse.json({ ok: true });
  }

  // /rekap (0 token AI summary outside #finance when no date arg)
  if (/^\/rekap(?:@\S+)?$/i.test(text)) {
    const snap = await getDashboardSnapshot(userId, !isNeonConfigured());
    const netText =
      snap.calories.netDelta <= 0
        ? `Defisit ${snap.calories.netDelta} kcal`
        : `Surplus +${snap.calories.netDelta} kcal`;
    await sendTelegramMessage({
      chatId: msg.chat.id,
      messageThreadId: msg.message_thread_id,
      text: `Rekap Hari Ini (0 Token):\n• Kalori Masuk: ${snap.calories.caloriesIn} / Base ${snap.calories.baselineTdee} kcal (${netText})\n• Protein: ${snap.calories.proteinG}/${snap.calories.proteinTargetG}g\n• Rokok: ${snap.habits.smokingToday}/${snap.habits.smokingQuota} btg\n• Jatah Kas: Rp ${snap.finance.safeToSpendDaily.toLocaleString("id-ID")}\n• Fokus Pomodoro: ${snap.focus?.sessionsToday ?? 0} sesi (${snap.focus?.minutesToday ?? 0} mnt)`,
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

  // Huawei Watch Fit 5 0-token wrist quick-replies in #briefing / #health
  const wristToken = text.toLowerCase();
  if (
    (topic === "briefing" || topic === "health") &&
    ["sudah", "aman", "+1", "bersih", "tidur"].includes(wristToken)
  ) {
    const wristAction: Record<
      string,
      { act: Parameters<typeof recordHabitCheckin>[0]["action"]; ack: string }
    > = {
      sudah: { act: "bab_clean", ack: "Check-in BAB bersih dicatat via Watch/TG!" },
      bersih: { act: "bab_clean", ack: "Check-in bersih hari ini tersimpan!" },
      aman: { act: "craving", ack: "Mantap! Craving tertahan — streak tetap aman." },
      "+1": { act: "smoking_plus", ack: "+1 batang rokok dicatat ke kuota hari ini." },
      tidur: { act: "sleep_clean", ack: "Check-in tidur tepat dicatat. Selamat istirahat!" },
    };
    const picked = wristAction[wristToken];
    if (picked && isNeonConfigured()) {
      await recordHabitCheckin({ userId, action: picked.act, source: "watch_tg" });
    }
    await sendTelegramMessage({
      chatId: msg.chat.id,
      messageThreadId: msg.message_thread_id,
      text: picked.ack,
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
  const replyMeta: Record<string, unknown> = {};
  const hasMoneyOrDebt = hasFinanceOrDebtSignal(text);
  const msgTime = msg.date ? new Date(msg.date * 1000) : new Date();

  if (topic === "finance") {
    reply = "Database Neon belum aktif untuk mencatat transaksi finance.";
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
      Object.assign(replyMeta, {
        calories: parsed.calories,
        proteinG: parsed.proteinG,
        carbsG: parsed.carbsG,
        fatG: parsed.fatG,
        fiberG: parsed.fiberG,
        foodId,
      });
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
  } else {
    const healthRes = text
      ? await executeHealthChatMessage({
          userId,
          text,
          topic,
          isDemo: !isNeonConfigured(),
          refDate: msgTime,
          source: "telegram",
        })
      : null;

    if (healthRes?.handled) {
      reply = healthRes.replyText;
      if (healthRes.loggedCount > 0) {
        replyMeta.healthLogged = true;
        replyMeta.healthDate = healthRes.targetIsoDate;
        replyMeta.healthDateLabel = healthRes.targetDateLabel;
      }
      if (healthRes.foodMeta) {
        Object.assign(replyMeta, {
          title: healthRes.foodMeta.title,
          calories: healthRes.foodMeta.calories,
          proteinG: healthRes.foodMeta.proteinG,
          carbsG: healthRes.foodMeta.carbsG,
          fatG: healthRes.foodMeta.fatG,
          fiberG: healthRes.foodMeta.fiberG,
          foodId: healthRes.primaryFoodId,
          tkpiGrounded: true,
          autoLogged: Boolean(healthRes.primaryFoodId),
        });
      }
      if (isNeonConfigured() && hasMoneyOrDebt && (topic === "health" || topic === "general")) {
        const finWeb = await handleFinanceWebMessage({
          userId,
          text,
          messageTime: msgTime,
          skipFoodCrossLog: healthRes.loggedFoodCount > 0,
        });
        if (finWeb.replyText) {
          reply += `\n\n${finWeb.replyText}`;
          if (finWeb.financeDelta !== 0) replyMeta.financeDelta = finWeb.financeDelta;
          if (finWeb.debtsLogged.length > 0) replyMeta.debtsLogged = finWeb.debtsLogged;
        }
      }
      if (healthRes.primaryFoodId) {
        replyMarkup = {
          inline_keyboard: [
            [{ text: "Koreksi 1/2 Porsi", callback_data: `food:half:${healthRes.primaryFoodId}` }],
          ],
        };
      }
    } else {
      if (isNeonConfigured() && hasMoneyOrDebt && (topic === "general" || topic === "health")) {
        const finWeb = await handleFinanceWebMessage({
          userId,
          text,
          messageTime: msgTime,
        });
        if (finWeb.replyText) {
          reply = finWeb.replyText;
          if (finWeb.financeDelta !== 0) replyMeta.financeDelta = finWeb.financeDelta;
          if (finWeb.debtsLogged.length > 0) replyMeta.debtsLogged = finWeb.debtsLogged;
          if (finWeb.crossLoggedFoods[0]) {
            const f = finWeb.crossLoggedFoods[0];
            Object.assign(replyMeta, {
              title: f.title,
              calories: f.calories,
              proteinG: f.proteinG,
              carbsG: f.carbsG,
              fatG: f.fatG,
              fiberG: f.fiberG,
              foodId: f.id,
              tkpiGrounded: true,
              autoLogged: true,
            });
          }
        }
      }
      if (!reply) {
        const ai = await generateCielText({
          prompt: `[Telegram #${topic}] ${text || "User mengirim pesan ke Ciel"}`,
        });
        reply = ai.text;
      }
    }
  }

  if (isNeonConfigured()) {
    await insertChatMessage({
      userId,
      topic,
      sender: "ciel",
      source: "telegram",
      body: reply,
      metadata: replyMeta,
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
