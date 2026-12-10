import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import { saveWidgetLayout } from "@/lib/store";
import type { WidgetLayoutItem } from "@/lib/types";

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const body = (await req.json().catch(() => ({}))) as {
    widgets?: WidgetLayoutItem[];
  };
  if (!Array.isArray(body.widgets) || body.widgets.length === 0) {
    return NextResponse.json({ error: "widgets array wajib diisi." }, { status: 400 });
  }

  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({ ok: true, isDemo: true, widgets: body.widgets });
  }

  await saveWidgetLayout(session.userId, body.widgets);
  return NextResponse.json({ ok: true, isDemo: false, widgets: body.widgets });
}
