import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import { generateCielText } from "@/lib/ai/provider";
import { DEMO_DASHBOARD_SNAPSHOT } from "@/lib/demo-data";
import type { DiabloWallet } from "@/lib/finance";
import { fallbackAnalyzeMessage } from "@/lib/finance-ai";
import {
  handleFinanceWebMessage,
  hasFinanceOrDebtSignal,
  isFinanceSlashCommand,
  type CrossLoggedFoodSummary,
  type LoggedDebtSummary,
} from "@/lib/finance-bot";
import { executeHealthChatMessage } from "@/lib/health-chat";
import {
  insertChatMessage,
  listChatMessages,
  recordFinanceTransaction,
} from "@/lib/store";
import {
  getTopicThreadMap,
  sendTelegramMessage,
} from "@/lib/telegram";
import type { ChatTopic } from "@/lib/types";

export const maxDuration = 30;

const DEMO_WALLETS: DiabloWallet[] = (
  DEMO_DASHBOARD_SNAPSHOT.finance.walletsPreview || []
).map((w) => ({
  id: w.id,
  name: w.name,
  balance: w.balance,
  role: w.role,
  locked: w.locked,
}));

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

  const isFinanceSlash = isFinanceSlashCommand(text);
  const shouldRunFinance =
    !text.startsWith("/rokok") &&
    !text.startsWith("/rekap") &&
    (topic === "finance" || hasFinanceOrDebtSignal(text));

  let replyParts: string[] = [];
  let telegramReplyParts: string[] = [];
  let provider: string = "deterministic";
  let softQuotaWarning: string | undefined;
  let foodId = "";
  let financeDelta = 0;
  let crossLoggedFood: CrossLoggedFoodSummary | null = null;
  let debtsLogged: LoggedDebtSummary[] = [];
  let healthResult: Awaited<ReturnType<typeof executeHealthChatMessage>> = null;

  // 1. Check Health actions/queries (allowHealth inside #finance when logging actions!)
  if (!isFinanceSlash) {
    healthResult = await executeHealthChatMessage({
      userId,
      text,
      topic,
      isDemo,
      byokGeminiKey: body.byokGeminiKey,
      source: "web",
      allowFinanceTopic: true,
    });
    if (healthResult?.handled) {
      replyParts.push(healthResult.replyText);
      telegramReplyParts.push(healthResult.replyText);
      foodId = healthResult.primaryFoodId || "";
    }
  }

  const hasHealthFood = Boolean(
    healthResult?.foodMeta || (healthResult?.handled && healthResult.loggedFoodCount > 0)
  );
  const hasHealthHandled = Boolean(healthResult?.handled);

  // 2. Run Finance & Utang/Piutang engine whenever topic is #finance or message contains money/debt cues
  if (shouldRunFinance) {
    if (!isDemo) {
      const finWeb = await handleFinanceWebMessage({
        userId,
        text,
        messageTime: new Date(),
        skipFoodCrossLog: hasHealthFood,
      });
      if (finWeb.replyText) {
        replyParts.push(finWeb.replyText);
        telegramReplyParts.push(finWeb.rawTelegramText || finWeb.replyText);
        financeDelta = finWeb.financeDelta;
        crossLoggedFood = finWeb.crossLoggedFoods[0] || null;
        debtsLogged = finWeb.debtsLogged;
        provider = hasHealthHandled ? "multi_domain" : "diablo_finance";
      } else if (!hasHealthHandled) {
        const fin = await recordFinanceTransaction({ userId, text, source: "ciel_chat" });
        if (fin.ok && fin.transaction) {
          financeDelta =
            fin.transaction.type === "income"
              ? fin.transaction.amount
              : -fin.transaction.amount;
          replyParts.push(fin.reply);
          telegramReplyParts.push(fin.reply);
        }
      }
    } else if (isNeonConfigured()) {
      const analysis = fallbackAnalyzeMessage(text, { wallets: DEMO_WALLETS }, [], new Date());
      const demoFinLines: string[] = [];
      for (const tx of analysis.transactions) {
        const signed = tx.type === "income" ? tx.amount : -tx.amount;
        financeDelta += signed;
        const wLabel = tx.walletName || tx.walletId || "Pilih dompet";
        demoFinLines.push(
          `• ${tx.type === "income" ? "+" : "-"}Rp ${tx.amount.toLocaleString("id-ID")} · ${tx.item} (${tx.category} · ${tx.intent} · ${wLabel})`
        );
      }
      for (const d of analysis.debtUpdates) {
        if (d.op === "add" && d.type === "piutang" && d.amount && d.walletId) {
          financeDelta -= d.amount;
        }
        debtsLogged.push({
          type: d.type,
          person: d.person,
          amount: d.amount,
          note: d.note || "",
          walletId: d.walletId || undefined,
        });
        const wObj = DEMO_WALLETS.find((w) => w.id === d.walletId);
        demoFinLines.push(
          `• ${d.type === "piutang" ? "Piutang" : "Utang"} ${d.person}: ${d.amount ? `Rp ${d.amount.toLocaleString("id-ID")}` : "?"}${d.note ? ` (${d.note})` : ""}${wObj ? ` · potong ${wObj.name}` : ""}`
        );
      }
      if (demoFinLines.length > 0) {
        replyParts.push(`Simulasi #finance (Demo):\n${demoFinLines.join("\n")}`);
        provider = hasHealthHandled ? "multi_domain" : "diablo_finance";
      } else if (!hasHealthHandled && topic === "finance") {
        replyParts.push(
          "Simulasi #finance (Demo): siap catat transaksi, ketik nominal mis. 'kopi 15.540 spay' atau 'kopi 22k pakai ShopeePay'."
        );
      }
    } else if (!hasHealthHandled) {
      replyParts.push(
        "Database Neon belum aktif. Aktifkan DATABASE_URL atau gunakan Try Live Demo untuk simulasi Finance."
      );
    }
  }

  // 3. Conversational AI fallback only when neither Health nor Finance/Debt produced a response
  if (replyParts.length === 0) {
    const ai = await generateCielText({
      prompt: `[Topic: #${topic}] User berkata: ${text}`,
      byokGeminiKey: body.byokGeminiKey,
    });
    replyParts.push(ai.text);
    telegramReplyParts.push(ai.text);
    provider = ai.provider;
    softQuotaWarning = ai.softQuotaWarning;
  }

  const replyText = replyParts.join("\n\n").trim();
  const telegramReplyText = telegramReplyParts.join("\n\n").trim();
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
      ...(financeDelta !== 0 ? { financeDelta } : {}),
      ...(debtsLogged.length > 0 ? { debtsLogged } : {}),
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
    ...(debtsLogged.length > 0 ? { debtsLogged } : {}),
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
    const mirrorThread = shouldRunFinance && topic === "finance" ? threadMap.finance : threadMap[topic];
    if (shouldRunFinance && telegramReplyText) {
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
