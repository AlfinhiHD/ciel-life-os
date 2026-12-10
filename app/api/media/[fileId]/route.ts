import { NextRequest, NextResponse } from "next/server";
import { getTelegramBotToken } from "@/lib/telegram";

/**
 * Proxies Telegram file_id directly so Neon DB stores zero binary image blobs (0 MB DB).
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  const { fileId } = await context.params;
  const token = getTelegramBotToken();

  if (!token || !fileId || fileId === "demo-meal") {
    return NextResponse.redirect(new URL("/assets/meal-indo-plate.png", _req.url));
  }

  try {
    const metaRes = await fetch(
      `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!metaRes.ok) {
      return NextResponse.json({ error: "Telegram file lookup failed" }, { status: 404 });
    }
    const meta = (await metaRes.json()) as {
      ok?: boolean;
      result?: { file_path?: string };
    };
    const filePath = meta.result?.file_path;
    if (!meta.ok || !filePath) {
      return NextResponse.json({ error: "File path unavailable" }, { status: 404 });
    }

    const fileRes = await fetch(
      `https://api.telegram.org/file/bot${token}/${filePath}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!fileRes.ok || !fileRes.body) {
      return NextResponse.json({ error: "Upstream media error" }, { status: 502 });
    }

    return new NextResponse(fileRes.body, {
      status: 200,
      headers: {
        "Content-Type": fileRes.headers.get("Content-Type") || "image/jpeg",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Proxy timeout" }, { status: 504 });
  }
}
