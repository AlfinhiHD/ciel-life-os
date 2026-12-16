import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import { generateCielText } from "@/lib/ai/provider";
import { parseFinanceQuickText } from "@/lib/finance";
import {
  handleFinanceWebMessage,
  isFinanceSlashCommand,
  type CrossLoggedFoodSummary,
} from "@/lib/finance-bot";
import { matchTkpiPreset } from "@/lib/nutrition";
import {
  insertChatMessage,
  insertFoodLog,
  listChatMessages,
  recordFinanceTransaction,
} from "@/lib/store";
import {
  getTopicThreadMap,
  sendTelegramMessage,
} from "@/lib/telegram";
import type { ChatTopic } from "@/lib/types";

export const maxDuration = 30;

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const topicParam = (req.nextUrl.searchParams.get("topic") || "all") as
    | ChatTopic
    | "all";
  const messages = await listChatMessages(
    session?.userId || DEMO_USER_ID,
    topicParam,
    !session || session.isDemo
  );
  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();

  const body = (await req.json().catch(() => ({}))) as {
    topic?: ChatTopic;
    text?: string;
    telegramFileId?: string;
    byokGeminiKey?: string;
  };

  const text = String(body.text || "").trim();
  const topic: ChatTopic = body.topic || "general";
  if (!text) {
    return NextResponse.json({ error: "Pesan tidak boleh kosong." }, { status: 400 });
  }

  const isFinanceRoute = topic === "finance" || isFinanceSlashCommand(text);
  const quickFin = parseFinanceQuickText(text, []);
  const amountRp = quickFin?.amount || 0;

  // Deterministic TKPI detection ONLY on #health / #general (never hijack #finance)
  const tkpi =
    !isFinanceRoute && (topic === "health" || topic === "general")
      ? matchTkpiPreset(text)
      : null;

  let replyText = "";
  let telegramReplyText = "";
  let provider: string = "deterministic";
  let softQuotaWarning: string | undefined;
  let foodId = "";
  let financeDelta = 0;
  let crossLoggedFood: CrossLoggedFoodSummary | null = null;

  if (isFinanceRoute) {
    if (!isDemo) {
      const finWeb = await handleFinanceWebMessage({
        userId,
        text,
        messageTime: new Date(),
      });
      if (finWeb.replyText) {
        replyText = finWeb.replyText;
        telegramReplyText = finWeb.rawTelegramText;
        financeDelta = finWeb.financeDelta;
        crossLoggedFood = finWeb.crossLoggedFoods[0] || null;
        provider = "diablo_finance";
      } else {
        const fin = await recordFinanceTransaction({ userId, text, source: "ciel_chat" });
        if (fin.ok && fin.transaction) {
          financeDelta =
            fin.transaction.type === "income"
              ? fin.transaction.amount
              : -fin.transaction.amount;
          replyText = fin.reply;
        } else {
          const ai = await generateCielText({
            prompt: `[Topic: #finance] User berkata: ${text}`,
            byokGeminiKey: body.byokGeminiKey,
          });
          replyText = ai.text;
          provider = ai.provider;
          softQuotaWarning = ai.softQuotaWarning;
        }
      }
    } else if (isNeonConfigured()) {
      const signedPrefix = quickFin?.type === "income" ? "+" : "-";
      replyText =
        amountRp > 0
          ? `Simulasi #finance (Demo): ${signedPrefix}Rp ${amountRp.toLocaleString("id-ID")} · ${quickFin?.item || text} dicatat ke Diablo.`
          : "Simulasi #finance (Demo): siap catat transaksi, ketik nominal mis. 'kopi 15.540 spay' atau 'kopi 22k pakai ShopeePay'.";
      financeDelta =
        amountRp > 0 ? (quickFin?.type === "income" ? amountRp : -amountRp) : 0;
    } else {
      replyText =
        "Database Neon belum aktif. Aktifkan DATABASE_URL atau gunakan Try Live Demo untuk simulasi Finance.";
    }
  } else if (tkpi) {
    replyText = `${tkpi.title} terdeteksi (${tkpi.calories} kcal · P ${tkpi.proteinG}g · TKPI).${
      amountRp > 0 ? ` Cashflow -Rp ${amountRp.toLocaleString("id-ID")} ikut dicatat.` : ""
    }${tkpi.hiddenCalorieQuestion ? ` ${tkpi.hiddenCalorieQuestion}` : ""}`;
  } else {
    const ai = await generateCielText({
      prompt: `[Topic: #${topic}] User berkata: ${text}`,
      byokGeminiKey: body.byokGeminiKey,
    });
    replyText = ai.text;
    provider = ai.provider;
    softQuotaWarning = ai.softQuotaWarning;
  }

  if (isDemo) {
    const demoMeta: Record<string, unknown> = {
      provider,
      softQuotaWarning,
      ...(tkpi
        ? {
            title: tkpi.title,
            calories: tkpi.calories,
            proteinG: tkpi.proteinG,
            carbsG: tkpi.carbsG,
            fatG: tkpi.fatG,
            fiberG: tkpi.fiberG,
            tkpiGrounded: true,
          }
        : {}),
      ...(financeDelta !== 0 || (!isFinanceRoute && amountRp > 0 && (topic === "health" || topic === "general"))
        ? { financeDelta: financeDelta || -amountRp }
        : {}),
    };
    return NextResponse.json({
      isDemo: true,
      userMessage: {
        id: `demo_${Date.now()}`,
        topic,
        sender: "user",
        source: "web",
        body: text,
        createdAt: new Date().toISOString(),
      },
      cielMessage: {
        id: `demo_ciel_${Date.now() + 1}`,
        topic,
        sender: "ciel",
        source: "web",
        body: replyText,
        metadata: demoMeta,
        createdAt: new Date().toISOString(),
      },
      softQuotaWarning,
    });
  }

  const userMsg = await insertChatMessage({
    userId,
    topic,
    sender: "user",
    source: "web",
    body: text,
    telegramFileId: body.telegramFileId,
  });

  if (tkpi && (topic === "health" || topic === "general")) {
    const savedFood = await insertFoodLog({
      userId,
      mealSlot: "lunch",
      title: tkpi.title,
      grams: tkpi.grams,
      calories: tkpi.calories,
      proteinG: tkpi.proteinG,
      carbsG: tkpi.carbsG,
      fatG: tkpi.fatG,
      fiberG: tkpi.fiberG,
      telegramFileId: body.telegramFileId,
      source: "web_chat",
    });
    foodId = savedFood.id;
  }

  if (amountRp > 0 && !isFinanceRoute && (topic === "health" || topic === "general")) {
    const fin = await recordFinanceTransaction({ userId, text, source: "ciel_crosslog" });
    if (fin.ok && fin.transaction) {
      financeDelta =
        fin.transaction.type === "income"
          ? fin.transaction.amount
          : -fin.transaction.amount;
    }
  }

  const metadata: Record<string, unknown> = {
    provider,
    softQuotaWarning,
    ...(tkpi
      ? {
          title: tkpi.title,
          calories: tkpi.calories,
          proteinG: tkpi.proteinG,
          carbsG: tkpi.carbsG,
          fatG: tkpi.fatG,
          fiberG: tkpi.fiberG,
          foodId,
          tkpiGrounded: true,
          autoLogged: Boolean(foodId),
        }
      : crossLoggedFood
        ? {
            title: crossLoggedFood.title,
            calories: crossLoggedFood.calories,
            proteinG: crossLoggedFood.proteinG,
            carbsG: crossLoggedFood.carbsG,
            fatG: crossLoggedFood.fatG,
            fiberG: crossLoggedFood.fiberG,
            foodId: crossLoggedFood.id,
            tkpiGrounded: true,
            autoLogged: true,
          }
        : {}),
    ...(financeDelta !== 0 ? { financeDelta } : {}),
  };

  const cielMsg = await insertChatMessage({
    userId,
    topic,
    sender: "ciel",
    source: "web",
    body: replyText,
    metadata,
  });

  // 2-way mirror out to Telegram Ciel HQ if configured
  const hqGroupId = (process.env.TELEGRAM_HQ_GROUP_ID || "").trim();
  const threadMap = getTopicThreadMap();
  if (hqGroupId) {
    const mirrorThread = isFinanceRoute ? threadMap.finance : threadMap[topic];
    if (isFinanceRoute && telegramReplyText) {
      await sendTelegramMessage({
        chatId: hqGroupId,
        messageThreadId: mirrorThread,
        text: `Alfin (via Web): ${text}\n\n${telegramReplyText}`,
        parseMode: "Markdown",
      });
    } else {
      await sendTelegramMessage({
        chatId: hqGroupId,
        messageThreadId: mirrorThread,
        text: `Alfin (via Web): ${text}\n\n${replyText}`,
      });
    }
  }

  return NextResponse.json({
    isDemo: false,
    userMessage: userMsg,
    cielMessage: cielMsg,
    softQuotaWarning,
  });
}
