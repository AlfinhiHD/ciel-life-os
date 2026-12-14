import { NextRequest, NextResponse } from "next/server";
import { readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured, queryRows } from "@/lib/db";
import { createAgendaEvent, deleteAgendaEvent } from "@/lib/store";

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const body = (await req.json().catch(() => ({}))) as {
    title?: string;
    tag?: string;
    dueAt?: string | null;
    note?: string;
  };
  if (!body.title?.trim()) {
    return NextResponse.json({ error: "Judul agenda wajib diisi." }, { status: 400 });
  }

  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({
      isDemo: true,
      agenda: {
        id: `ag_demo_${Date.now()}`,
        title: body.title.trim(),
        tag: body.tag || "Event",
        dueAt: body.dueAt || null,
        note: body.note || "Mode demo",
        completed: false,
      },
    });
  }

  const agenda = await createAgendaEvent({
    userId: session.userId,
    title: body.title.trim(),
    tag: body.tag || "Event",
    dueAt: body.dueAt,
    note: body.note,
  });
  return NextResponse.json({ isDemo: false, agenda });
}

export async function PATCH(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    completed?: boolean;
  };
  if (!body.id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }
  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({ ok: true, isDemo: true });
  }
  await queryRows(
    `UPDATE life.agenda_events SET completed = $3 WHERE user_id = $1 AND id = $2`,
    [session.userId, body.id, Boolean(body.completed)]
  );
  return NextResponse.json({ ok: true, isDemo: false });
}

export async function DELETE(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }
  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({ ok: true, isDemo: true });
  }
  await deleteAgendaEvent(session.userId, id);
  return NextResponse.json({ ok: true, isDemo: false });
}
