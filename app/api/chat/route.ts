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
import {
  executeHealthChatMessage,
  resolveHealthDate,
} from "@/lib/health-chat";
import {
  insertChatMessage,
  listChatMessages,
  recordFinanceTransaction,
} from "@/lib/store";
import {
  getTopicThreadMap,
  sendTelegramMessage,
} from "@/lib/telegram";
import { getWibParts } from "@/lib/time-theme";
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
  const resolvedDate = resolveHealthDate(text);
  const { isoDate: todayWibIso } = getWibParts();

  let replyText = "";
  let telegramReplyText = "";
  let provider: string = "deterministic";
  let softQuotaWarning: string | undefined;
  let foodId = "";
  let financeDelta = 0;
  let crossLoggedFood: CrossLoggedFoodSummary | null = null;
  let healthResult: Awaited<ReturnType<typeof executeHealthChatMessage>> = null;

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
  } else {
    healthResult = await executeHealthChatMessage({
      userId,
      text,
      topic,
      isDemo,
      byokGeminiKey: body.byokGeminiKey,
      source: "web",
    });

    if (healthResult?.handled) {
      replyText = healthResult.replyText;
      foodId = healthResult.primaryFoodId || "";
      if (amountRp > 0 && (topic === "health" || topic === "general")) {
        replyText += `\nCashflow -Rp ${amountRp.toLocaleString("id-ID")} ikut dicatat.`;
      }
    } else {
      const ai = await generateCielText({
        prompt: `[Topic: #${topic}] User berkata: ${text}`,
        byokGeminiKey: body.byokGeminiKey,
      });
      replyText = ai.text;
      provider = ai.provider;
      softQuotaWarning = ai.softQuotaWarning;
    }
  }

  const healthFood = healthResult?.foodMeta;
  const isHealthLogged = Boolean(healthResult?.handled && healthResult.loggedCount > 0);

  if (isDemo) {
    const demoMeta: Record<string, unknown> = {
      provider,
      softQuotaWarning,
      ...(isHealthLogged
        ? {
            healthLogged: true,
            healthDate: healthResult?.targetIsoDate,
            healthDateLabel: healthResult?.targetDateLabel,
          }
        : {}),
      ...(healthFood
        ? {
            title: healthFood.title,
            calories: healthFood.calories,
            proteinG: healthFood.proteinG,
            carbsG: healthFood.carbsG,
            fatG: healthFood.fatG,
            fiberG: healthFood.fiberG,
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

  if (amountRp > 0 && !isFinanceRoute && (topic === "health" || topic === "general")) {
    const finDate =
      resolvedDate.matched && resolvedDate.isoDate !== todayWibIso
        ? resolvedDate.date
        : undefined;
    const fin = await recordFinanceTransaction({
      userId,
      text,
      source: "ciel_crosslog",
      createdAt: finDate,
    });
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
    ...(isHealthLogged
      ? {
          healthLogged: true,
          healthDate: healthResult?.targetIsoDate,
          healthDateLabel: healthResult?.targetDateLabel,
        }
      : {}),
    ...(healthFood
      ? {
          title: healthFood.title,
          calories: healthFood.calories,
          proteinG: healthFood.proteinG,
          carbsG: healthFood.carbsG,
          fatG: healthFood.fatG,
          fiberG: healthFood.fiberG,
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
