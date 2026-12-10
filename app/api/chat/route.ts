import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import { generateCielText } from "@/lib/ai/provider";
import { matchTkpiPreset } from "@/lib/nutrition";
import {
  insertChatMessage,
  insertFoodLog,
  listChatMessages,
} from "@/lib/store";
import {
  forwardFinanceToDiablo,
  getTopicThreadMap,
  sendTelegramMessage,
} from "@/lib/telegram";
import type { ChatTopic } from "@/lib/types";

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

  // Deterministic TKPI cross-log detection first (0 AI token)
  const tkpi = matchTkpiPreset(text);
  const rpMatch = text.match(/\b(\d+)\s?(k|rb)\b/i);
  const amountRp = rpMatch ? Number(rpMatch[1]) * 1000 : 0;

  let replyText = "";
  let provider: string = "deterministic";
  let softQuotaWarning: string | undefined;

  if (tkpi) {
    replyText = `${tkpi.title} terdeteksi (${tkpi.calories} kcal · P ${tkpi.proteinG}g · TKPI).${
      amountRp > 0 ? ` Cashflow -Rp ${amountRp.toLocaleString("id-ID")} ikut dicatat.` : ""
    }${tkpi.hiddenCalorieQuestion ? ` ${tkpi.hiddenCalorieQuestion}` : ""}`;
  } else if (topic === "finance") {
    const bridged = await forwardFinanceToDiablo({
      userId,
      text,
      telegramFileId: body.telegramFileId,
    });
    replyText =
      bridged.reply ||
      "Sip, sudah kutandai untuk #finance Diablo! Gunakan Web Diablo/Ciel untuk detail nominal.";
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
        metadata: { provider, softQuotaWarning },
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
      telegramFileId: body.telegramFileId,
      source: "web_chat",
    });
  }

  if (amountRp > 0 && topic === "general") {
    await forwardFinanceToDiablo({
      userId,
      text,
      telegramFileId: body.telegramFileId,
    });
  }

  const cielMsg = await insertChatMessage({
    userId,
    topic,
    sender: "ciel",
    source: "web",
    body: replyText,
    metadata: { provider, softQuotaWarning },
  });

  // 2-way mirror out to Telegram Ciel HQ if configured
  const hqGroupId = (process.env.TELEGRAM_HQ_GROUP_ID || "").trim();
  const threadMap = getTopicThreadMap();
  if (hqGroupId) {
    await sendTelegramMessage({
      chatId: hqGroupId,
      messageThreadId: threadMap[topic],
      text: `[Web -> #${topic}] ${text}\n\nCiel: ${replyText}`,
    });
  }

  return NextResponse.json({
    isDemo: false,
    userMessage: userMsg,
    cielMessage: cielMsg,
    softQuotaWarning,
  });
}
