import { NextRequest, NextResponse } from "next/server";
import { DEMO_USER_ID, readSessionFromRequest } from "@/lib/auth";
import { isNeonConfigured, queryRows } from "@/lib/db";
import {
  evaluateLabSubmission,
  generateCourseBundleFromTopic,
  getCourseBundleWithContents,
  getCourseItemContent,
  getLearnCatalog,
  mergeCatalogEntries,
  tryWriteLocalLearnBundle,
  type LearnLabCheck,
  type LearnQuizData,
} from "@/lib/learn";
import {
  getCustomCourseBundle,
  getLearningNote,
  listBestQuizScoresByCourse,
  listCompletedModules,
  listCompletedModulesByCourse,
  listCustomCourseBundles,
  listLearnFolders,
  listQuizAttempts,
  saveCustomCourseBundle,
  saveLearnFolders,
  saveLearningNote,
  setModuleCompleted,
} from "@/lib/store";
import { sanitizeLearnFolders, type LearnFolder } from "@/lib/learn-progress";
import { getTopicThreadMap, sendTelegramMessage } from "@/lib/telegram";

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();

  const slug = req.nextUrl.searchParams.get("slug");
  const itemFile = req.nextUrl.searchParams.get("file");
  const moduleId = req.nextUrl.searchParams.get("moduleId") || "1.1";

  const [baseCatalog, customBundles] = await Promise.all([
    getLearnCatalog(),
    listCustomCourseBundles(userId, isDemo),
  ]);
  const catalog = mergeCatalogEntries(
    baseCatalog,
    customBundles.map((b) => b.catalog)
  );
  if (!slug) {
    const [completedByCourse, bestQuizScoresByCourse, folders] = await Promise.all([
      listCompletedModulesByCourse(userId, isDemo),
      listBestQuizScoresByCourse(userId, isDemo),
      listLearnFolders(userId, isDemo),
    ]);
    return NextResponse.json({
      catalog,
      completedByCourse,
      bestQuizScoresByCourse,
      folders,
    });
  }

  const customBundle = await getCustomCourseBundle(userId, slug, isDemo);
  const loadedBundle = customBundle
    ? { course: customBundle.course, itemsContent: customBundle.files }
    : await getCourseBundleWithContents(slug);
  const course = loadedBundle.course;
  const itemsContent = loadedBundle.itemsContent;
  const resolvedFile =
    itemFile || course.tracks[0]?.items[0]?.file || "modules/2.4-react-ecosystem.md";
  const content = itemsContent[resolvedFile] ?? "";

  const [note, attempts, completedModuleIds, completedByCourse, bestQuizScoresByCourse] =
    await Promise.all([
      isDemo
        ? Promise.resolve({
            contentMd: `# Catatan ${slug} (${moduleId})\n\n- Ringkas inti materi di sini.\n- Export ke .md kapan saja tanpa Notion.`,
            panelMode: "right" as const,
          })
        : getLearningNote({ userId, courseSlug: slug, moduleId }),
      listQuizAttempts(userId, slug, isDemo),
      listCompletedModules(userId, slug, isDemo),
      listCompletedModulesByCourse(userId, isDemo),
      listBestQuizScoresByCourse(userId, isDemo),
    ]);

  return NextResponse.json({
    catalog,
    course,
    itemFile: resolvedFile,
    content,
    itemsContent,
    note,
    attempts,
    completedModuleIds,
    completedByCourse,
    bestQuizScoresByCourse,
  });
}

export async function POST(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const userId = session?.userId || DEMO_USER_ID;
  const isDemo = !session || session.isDemo || !isNeonConfigured();

  const body = (await req.json().catch(() => ({}))) as {
    action?:
      | "save_note"
      | "submit_quiz"
      | "complete_module"
      | "generate_course"
      | "evaluate_lab"
      | "save_folders";
    folders?: LearnFolder[];
    courseSlug?: string;
    moduleId?: string;
    completed?: boolean;
    title?: string;
    contentMd?: string;
    panelMode?: "right" | "bottom";
    quizFile?: string;
    quizData?: LearnQuizData;
    answers?: number[];
    topic?: string;
    category?: string;
    level?: string;
    dueDate?: string;
    videoUrl?: string;
    byokGeminiKey?: string;
    labTitle?: string;
    labPrompt?: string;
    starterSql?: string;
    submission?: string;
    expectedHints?: string[];
    checks?: LearnLabCheck[];
  };

  if (body.action === "evaluate_lab") {
    const submission = (body.submission || "").trim();
    if (!submission) {
      return NextResponse.json({ error: "Jawaban lab masih kosong." }, { status: 400 });
    }
    const { evaluation, provider } = await evaluateLabSubmission({
      title: body.labTitle || "Lab Praktik",
      prompt: body.labPrompt || "",
      starterSql: body.starterSql || "",
      submission,
      expectedHints: Array.isArray(body.expectedHints) ? body.expectedHints : [],
      checks: Array.isArray(body.checks) ? body.checks : undefined,
      byokGeminiKey: body.byokGeminiKey,
    });
    return NextResponse.json({ ok: true, provider, evaluation });
  }

  if (body.action === "generate_course") {
    const topic = (body.topic || "").trim();
    if (!topic) {
      return NextResponse.json({ error: "Topik kursus wajib diisi." }, { status: 400 });
    }
    const category = (body.category || "Custom").trim();
    const level = (body.level || "Menengah").trim();
    const dueDate =
      (body.dueDate || "").trim() ||
      new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

    const { bundle, provider } = await generateCourseBundleFromTopic({
      topic,
      category,
      level,
      dueDate,
      videoUrl: body.videoUrl,
      byokGeminiKey: body.byokGeminiKey,
    });

    const writtenLocal = isDemo ? false : await tryWriteLocalLearnBundle(bundle);
    if (!isDemo) {
      await saveCustomCourseBundle(userId, bundle);
    }

    return NextResponse.json({
      ok: true,
      isDemo,
      provider,
      writtenLocal,
      bundle,
    });
  }

  if (body.action === "save_folders") {
    const cleanFolders = sanitizeLearnFolders(body.folders);
    const saved = isDemo
      ? cleanFolders
      : await saveLearnFolders(userId, cleanFolders);
    return NextResponse.json({ ok: true, isDemo, folders: saved });
  }

  if (!body.courseSlug) {
    return NextResponse.json({ error: "courseSlug required" }, { status: 400 });
  }

  if (body.action === "complete_module") {
    const completed = body.completed !== false;
    if (!isDemo) {
      await setModuleCompleted({
        userId,
        courseSlug: body.courseSlug,
        moduleId: body.moduleId || "1.1",
        completed,
      });
    }
    return NextResponse.json({ ok: true, isDemo, completed });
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
    const customBundle = await getCustomCourseBundle(userId, body.courseSlug, isDemo);
    const rawQuiz =
      customBundle?.files?.[body.quizFile] ??
      (await getCourseItemContent(body.courseSlug, body.quizFile).catch(() => ""));
    const quiz = rawQuiz ? (JSON.parse(rawQuiz) as LearnQuizData) : body.quizData;
    if (!quiz) {
      return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    }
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
      if (passed && body.moduleId) {
        await setModuleCompleted({
          userId,
          courseSlug: body.courseSlug,
          moduleId: body.moduleId,
          completed: true,
        });
      }
      const hqGroupId = (process.env.TELEGRAM_HQ_GROUP_ID || "").trim();
      const threads = getTopicThreadMap();
      if (hqGroupId && passed) {
        await sendTelegramMessage({
          chatId: hqGroupId,
          messageThreadId: threads.learn,
          text: `[Ciel Learn] Lulus kuis "${quiz.title}" (${body.courseSlug}) dengan skor ${scorePct}%!`,
        });
      }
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
