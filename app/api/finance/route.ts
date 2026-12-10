import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { buildFinanceCsv } from "@/lib/finance";
import { getFinanceOverview } from "@/lib/store";
import { forwardFinanceToDiablo } from "@/lib/telegram";

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo;

  const overview = await getFinanceOverview(userId, isDemo);
  if (req.nextUrl.searchParams.get("format") === "csv") {
    const csv = buildFinanceCsv(overview.transactions);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="ciel-finance-laporan.csv"',
      },
    });
  }

  return NextResponse.json(overview);
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { text?: string };
  if (!body.text?.trim()) {
    return NextResponse.json({ error: "text required" }, { status: 400 });
  }
  if (session.isDemo) {
    return NextResponse.json({
      ok: true,
      isDemo: true,
      reply: `Simulasi Finance (Demo): "${body.text.trim()}" dicatat.`,
    });
  }
  const bridged = await forwardFinanceToDiablo({
    userId: session.userId,
    text: body.text.trim(),
  });
  return NextResponse.json({
    ok: true,
    forwarded: bridged.forwarded,
    reply:
      bridged.reply ||
      "Transaksi diteruskan ke Diablo Finance API. Refresh untuk melihat saldo terbaru.",
  });
}
