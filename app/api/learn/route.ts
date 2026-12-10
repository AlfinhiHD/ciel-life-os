import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured, queryRows } from "@/lib/db";
import {
  getCourseDetail,
  getCourseItemContent,
  getLearnCatalog,
  type LearnQuizData,
} from "@/lib/learn";
import {
  getLearningNote,
  listQuizAttempts,
  saveLearningNote,
} from "@/lib/store";

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();

  const slug = req.nextUrl.searchParams.get("slug");
  const itemFile = req.nextUrl.searchParams.get("file");
  const moduleId = req.nextUrl.searchParams.get("moduleId") || "2.4";

  const catalog = await getLearnCatalog();
  if (!slug) {
    return NextResponse.json({ catalog });
  }

  const course = await getCourseDetail(slug);
  const resolvedFile =
    itemFile || course.tracks[0]?.items[0]?.file || "modules/2.4-react-ecosystem.md";
  const content = await getCourseItemContent(slug, resolvedFile);

  const [note, attempts] = await Promise.all([
    isDemo
      ? Promise.resolve({
          contentMd: `# Catatan ${slug} (${moduleId})\n\n- Ringkas inti materi di sini.\n- Export ke .md kapan saja tanpa Notion.`,
          panelMode: "right" as const,
        })
      : getLearningNote({ userId, courseSlug: slug, moduleId }),
    listQuizAttempts(userId, slug, isDemo),
  ]);

  return NextResponse.json({
    catalog,
    course,
    itemFile: resolvedFile,
    content,
    note,
    attempts,
  });
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();

  const body = (await req.json().catch(() => ({}))) as {
    action?: "save_note" | "submit_quiz" | "complete_module";
    courseSlug?: string;
    moduleId?: string;
    title?: string;
    contentMd?: string;
    panelMode?: "right" | "bottom";
    quizFile?: string;
    answers?: number[];
  };

  if (!body.courseSlug) {
    return NextResponse.json({ error: "courseSlug required" }, { status: 400 });
  }

  if (body.action === "save_note") {
    if (!isDemo) {
      await saveLearningNote({
        userId,
        courseSlug: body.courseSlug,
        moduleId: body.moduleId || "1.1",
        title: body.title || "",
        contentMd: body.contentMd || "",
        panelMode: body.panelMode === "bottom" ? "bottom" : "right",
      });
    }
    return NextResponse.json({ ok: true, isDemo });
  }

  if (body.action === "submit_quiz" && body.quizFile && Array.isArray(body.answers)) {
    const rawQuiz = await getCourseItemContent(body.courseSlug, body.quizFile);
    const quiz = JSON.parse(rawQuiz) as LearnQuizData;
    const total = quiz.questions.length || 1;
    let correct = 0;
    quiz.questions.forEach((q, idx) => {
      if (body.answers![idx] === q.correctIndex) correct += 1;
    });
    const scorePct = Math.round((correct / total) * 100);
    const passed = scorePct >= quiz.passingScore;

    if (!isDemo) {
      await queryRows(
        `INSERT INTO life.quiz_attempts (id, user_id, course_slug, quiz_id, score_pct, passed, answers)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [
          `qa_${Date.now()}`,
          userId,
          body.courseSlug,
          quiz.id,
          scorePct,
          passed,
          JSON.stringify(body.answers),
        ]
      );
    }

    return NextResponse.json({
      ok: true,
      scorePct,
      passed,
      passingScore: quiz.passingScore,
    });
  }

  return NextResponse.json({ error: "Invalid learn action" }, { status: 400 });
}
