import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import {
  deleteLearningNote,
  listLearningNotes,
  saveLearningNote,
} from "@/lib/store";

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();

  const notes = await listLearningNotes(userId, isDemo);
  return NextResponse.json({ notes, isDemo });
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();

  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    courseSlug?: string;
    moduleId?: string;
    title?: string;
    contentMd?: string;
    panelMode?: "right" | "bottom";
  };

  const courseSlug = (body.courseSlug || "personal").trim();
  const moduleId =
    (body.moduleId || "").trim() || `page_${Date.now().toString(36)}`;
  const title = (body.title || "").trim() || "Catatan Tanpa Judul";
  const contentMd = typeof body.contentMd === "string" ? body.contentMd : "";
  const panelMode = body.panelMode === "bottom" ? "bottom" : "right";

  if (isDemo) {
    return NextResponse.json({
      ok: true,
      isDemo: true,
      note: {
        id: body.id || `demo_${Date.now().toString(36)}`,
        courseSlug,
        moduleId,
        title,
        contentMd,
        panelMode,
        updatedAt: new Date().toISOString(),
      },
    });
  }

  const saved = await saveLearningNote({
    id: body.id,
    userId,
    courseSlug,
    moduleId,
    title,
    contentMd,
    panelMode,
  });

  return NextResponse.json({ ok: true, isDemo: false, note: saved });
}

export async function DELETE(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  if (!isDemo) {
    await deleteLearningNote(userId, id);
  }
  return NextResponse.json({ ok: true, isDemo });
}
