import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured, queryRows } from "@/lib/db";
import { DEMO_DASHBOARD_SNAPSHOT } from "@/lib/demo-data";
import { deleteTask, upsertTask } from "@/lib/store";
import type {
  TaskCategory,
  TaskChecklistItem,
  TaskStatus,
} from "@/lib/types";

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({ tasks: DEMO_DASHBOARD_SNAPSHOT.tasks });
  }
  const rows = await queryRows(
    `SELECT id, user_id AS "userId", title, description, category, status,
            due_date AS "dueDate", tags, checklist,
            linked_course_slug AS "linkedCourseSlug",
            linked_module_id AS "linkedModuleId"
     FROM life.tasks WHERE user_id = $1
     ORDER BY sort_order ASC, due_date ASC NULLS LAST`,
    [session.userId]
  );
  return NextResponse.json({ tasks: rows || [] });
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    title?: string;
    description?: string;
    category?: TaskCategory;
    status?: TaskStatus;
    dueDate?: string | null;
    tags?: string[];
    checklist?: TaskChecklistItem[];
    linkedCourseSlug?: string;
    linkedModuleId?: string;
  };

  if (!body.title?.trim()) {
    return NextResponse.json({ error: "Judul task wajib diisi." }, { status: 400 });
  }

  const userId = session?.userId || DEMO_USER_ID;
  if (!session || session.isDemo || !isNeonConfigured()) {
    return NextResponse.json({
      isDemo: true,
      task: {
        id: body.id || `demo_task_${Date.now()}`,
        userId,
        title: body.title.trim(),
        description: body.description || "",
        category: body.category || "Project",
        status: body.status || "backlog",
        dueDate: body.dueDate || null,
        tags: body.tags || [],
        checklist: body.checklist || [],
        linkedCourseSlug: body.linkedCourseSlug || "",
        linkedModuleId: body.linkedModuleId || "",
      },
    });
  }

  const task = await upsertTask({
    userId,
    id: body.id,
    title: body.title.trim(),
    description: body.description,
    category: body.category || "Project",
    status: body.status || "backlog",
    dueDate: body.dueDate,
    tags: body.tags,
    checklist: body.checklist,
    linkedCourseSlug: body.linkedCourseSlug,
    linkedModuleId: body.linkedModuleId,
  });
  return NextResponse.json({ isDemo: false, task });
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
  await deleteTask(session.userId, id);
  return NextResponse.json({ ok: true, isDemo: false });
}
