import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import {
  buildPeriodCsv,
  computeMidMonthAudit,
  computePeriodReport,
  type DiabloTransaction,
} from "@/lib/finance";
import { buildMidMonthAuditPdf } from "@/lib/pdf-report";
import {
  deleteFinanceTransaction,
  getFinanceOverview,
  moveFinanceTransactionDate,
  mutateFinanceProfile,
  recordFinanceTransaction,
  updateFinanceTransaction,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo;

  const overview = await getFinanceOverview(userId, isDemo);
  const formatParam =
    req.nextUrl.searchParams.get("format") ||
    req.nextUrl.searchParams.get("export") ||
    "";
  const periodParam = req.nextUrl.searchParams.get("period") || "";

  if (formatParam === "audit-pdf") {
    const audit = computeMidMonthAudit(overview, overview.transactions, periodParam || null);
    const pdfBuf = buildMidMonthAuditPdf(audit, overview);
    return new NextResponse(new Uint8Array(pdfBuf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="ciel-mid-month-audit-${audit.period.key}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (formatParam === "csv") {
    const report = computePeriodReport(overview, overview.transactions, periodParam || null);
    const csv = buildPeriodCsv(report);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ciel-finance-laporan-${report.period.key}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return NextResponse.json(overview, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown> & {
    action?: string;
    text?: string;
    walletId?: string;
    txId?: string;
    intent?: DiabloTransaction["intent"];
  };

  const action = String(body.action || (body.text ? "log_transaction" : ""));
  if (!action) {
    return NextResponse.json({ error: "action or text required" }, { status: 400 });
  }

  if (session.isDemo) {
    return NextResponse.json({
      ok: true,
      isDemo: true,
      reply: body.text
        ? `Simulasi Finance (Demo): "${String(body.text).trim()}" dicatat.`
        : `Simulasi Finance (${action}) diterapkan di tampilan Demo.`,
    });
  }

  if (!isNeonConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Database Neon belum aktif di environment." },
      { status: 503 }
    );
  }

  let result: { ok: boolean; reply: string; anomaly?: unknown } = { ok: false, reply: "" };

  if (action === "log_transaction" || action === "log_expense") {
    result = await recordFinanceTransaction({
      userId: session.userId,
      text: body.text ? String(body.text) : undefined,
      walletId: body.walletId ? String(body.walletId) : undefined,
      type: body.type === "income" ? "income" : body.type === "expense" ? "expense" : undefined,
      amount: typeof body.amount === "number" ? body.amount : Number(body.amount) || undefined,
      item: typeof body.item === "string" ? body.item : undefined,
      category: typeof body.category === "string" ? body.category : undefined,
      intent: body.intent,
      notes: typeof body.notes === "string" ? body.notes : undefined,
      source: typeof body.source === "string" ? body.source : "ciel_web",
    });
  } else if (action === "delete_transaction" || action === "delete_tx") {
    result = await deleteFinanceTransaction(session.userId, String(body.txId || ""));
  } else if (action === "move_tx_date") {
    result = await moveFinanceTransactionDate({
      userId: session.userId,
      txId: String(body.txId || ""),
      date: typeof body.date === "string" ? body.date : undefined,
      time: typeof body.time === "string" ? body.time : undefined,
      createdAt: typeof body.createdAt === "string" ? body.createdAt : undefined,
    });
  } else if (action === "change_wallet" || action === "toggle_intent" || action === "edit_tx") {
    result = await updateFinanceTransaction({
      userId: session.userId,
      txId: String(body.txId || ""),
      walletId: body.walletId ? String(body.walletId) : undefined,
      intent: body.intent,
      amount: body.amount !== undefined ? Number(body.amount) : undefined,
      item: typeof body.item === "string" ? body.item : undefined,
    });
  } else {
    result = await mutateFinanceProfile(session.userId, { ...body, action });
  }

  const overview = await getFinanceOverview(session.userId, false);
  return NextResponse.json(
    {
      ok: result.ok,
      isDemo: false,
      reply: result.reply,
      ...(result.anomaly ? { anomaly: result.anomaly } : {}),
      overview,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
