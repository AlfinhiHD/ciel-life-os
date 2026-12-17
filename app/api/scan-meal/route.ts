import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { generateCielText } from "@/lib/ai/provider";
import { isNeonConfigured } from "@/lib/db";
import {
  matchTkpiPreset,
  parseAiFoodScanJson,
  type ParsedFoodEstimate,
} from "@/lib/nutrition";
import { insertChatMessage, insertFoodLog } from "@/lib/store";
import { getTelegramBotToken, getTopicThreadMap } from "@/lib/telegram";

async function uploadPhotoToTelegramHq(
  imageBase64: string,
  mimeType: string,
  caption: string
): Promise<string> {
  const token = getTelegramBotToken();
  const groupId = (process.env.TELEGRAM_HQ_GROUP_ID || "").trim();
  const healthThread = getTopicThreadMap().health;
  if (!token || !groupId || !imageBase64) return "";

  try {
    const cleanB64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
    const bytes = Buffer.from(cleanB64, "base64");
    const ext = mimeType.includes("png") ? "png" : "jpg";
    const form = new FormData();
    form.append("chat_id", groupId);
    if (healthThread) form.append("message_thread_id", String(healthThread));
    form.append("caption", caption.slice(0, 900));
    form.append("photo", new Blob([bytes], { type: mimeType || "image/jpeg" }), `meal.${ext}`);

    const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return "";
    const json = (await res.json()) as {
      ok?: boolean;
      result?: { photo?: Array<{ file_id: string }> };
    };
    const photos = json.result?.photo;
    return photos?.length ? photos[photos.length - 1].file_id : "";
  } catch {
    return "";
  }
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();

  const body = (await req.json().catch(() => ({}))) as {
    text?: string;
    imageBase64?: string;
    imageMimeType?: string;
    mealSlot?: "breakfast" | "lunch" | "dinner" | "snack";
    multiplier?: number;
    saveToLog?: boolean;
    byokGeminiKey?: string;
    date?: string;
    loggedAt?: string;
  };

  const rawText = String(body.text || "").trim();
  const cleanB64 = body.imageBase64
    ? body.imageBase64.replace(/^data:[^;]+;base64,/, "")
    : "";
  const mult = body.multiplier === 0.5 ? 0.5 : 1;

  let estimate: ParsedFoodEstimate | null =
    !cleanB64 && rawText ? matchTkpiPreset(rawText) : null;
  let provider = "deterministic";
  let softQuotaWarning: string | undefined;

  if (!estimate) {
    const aiPrompt = `Analisis makanan Indonesia atau label gizi kemasan berikut dengan referensi TKPI Kemenkes RI.
${rawText ? `Keterangan user: "${rawText}"` : "Analisa foto makanan / label nutrisi ini."}
Balas HANYA JSON valid:
{"title":"nama menu singkat","grams":300,"calories":500,"proteinG":30,"carbsG":55,"fatG":14,"fiberG":5,"hiddenCalorieQuestion":"maks 1 pertanyaan singkat bila ada kuah/santan/minyak/gula tersembunyi atau kosong"}`;

    const ai = await generateCielText({
      prompt: aiPrompt,
      imageBase64: cleanB64 || null,
      imageMimeType: body.imageMimeType || "image/jpeg",
      byokGeminiKey: body.byokGeminiKey,
    });
    provider = ai.provider;
    softQuotaWarning = ai.softQuotaWarning;
    estimate = parseAiFoodScanJson(ai.text);
  }

  const finalEstimate: ParsedFoodEstimate = estimate || {
    title: rawText || "Porsi Makanan Indonesia",
    grams: 320,
    calories: 520,
    proteinG: 26,
    carbsG: 62,
    fatG: 16,
    fiberG: 4,
    hiddenCalorieQuestion: "Ada tambahan sambal berminyak atau minuman manis?",
  };

  const scaled = {
    title: mult === 0.5 ? `${finalEstimate.title} (1/2 porsi)` : finalEstimate.title,
    grams: Math.round(finalEstimate.grams * mult),
    calories: Math.round(finalEstimate.calories * mult),
    proteinG: Number((finalEstimate.proteinG * mult).toFixed(1)),
    carbsG: Number((finalEstimate.carbsG * mult).toFixed(1)),
    fatG: Number((finalEstimate.fatG * mult).toFixed(1)),
    fiberG: Number((finalEstimate.fiberG * mult).toFixed(1)),
    hiddenCalorieQuestion: finalEstimate.hiddenCalorieQuestion,
  };

  let telegramFileId = cleanB64 && isDemo ? "demo-meal" : "";
  if (!isDemo && cleanB64) {
    telegramFileId = await uploadPhotoToTelegramHq(
      cleanB64,
      body.imageMimeType || "image/jpeg",
      `[Web Scan] ${scaled.title} · ${scaled.calories} kcal (P ${scaled.proteinG}g)`
    );
  }

  let savedFood = null;
  if (body.saveToLog !== false && !isDemo) {
    const resolvedLoggedAt = body.loggedAt
      ? body.loggedAt
      : body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date.trim())
        ? `${body.date.trim()}T12:30:00+07:00`
        : undefined;
    savedFood = await insertFoodLog({
      userId,
      mealSlot: body.mealSlot || "lunch",
      title: scaled.title,
      grams: scaled.grams,
      calories: scaled.calories,
      proteinG: scaled.proteinG,
      carbsG: scaled.carbsG,
      fatG: scaled.fatG,
      fiberG: scaled.fiberG,
      tkpiVerified: true,
      telegramFileId,
      source: cleanB64 ? "scanner" : "web",
      loggedAt: resolvedLoggedAt,
    });

    await insertChatMessage({
      userId,
      topic: "health",
      sender: "ciel",
      source: "web",
      telegramFileId,
      body: `[TKPI Scan] ${scaled.title}: ${scaled.calories} kcal (P ${scaled.proteinG}g · K ${scaled.carbsG}g · L ${scaled.fatG}g)`,
    });
  }

  return NextResponse.json({
    ok: true,
    isDemo,
    provider,
    softQuotaWarning,
    telegramFileId: telegramFileId || undefined,
    estimate: scaled,
    foodLog: savedFood,
  });
}
