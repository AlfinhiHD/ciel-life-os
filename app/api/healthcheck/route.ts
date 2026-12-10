import { NextResponse } from "next/server";
import { isNeonConfigured } from "@/lib/db";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "ciel-life-os",
    neonConfigured: isNeonConfigured(),
    hasGeminiKey: Boolean((process.env.GEMINI_API_KEY || "").trim()),
    hasTelegramBot: Boolean((process.env.TELEGRAM_BOT_TOKEN || "").trim()),
  });
}
