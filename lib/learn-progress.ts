import { getCourseProgress } from "./learn-sort.ts";

export type LearnFolderColorPreset = "amber" | "sage" | "coral" | "neutral";
export type LearnFolderColor = LearnFolderColorPreset | `#${string}`;

export interface LearnFolder {
  id: string;
  name: string;
  color: LearnFolderColor;
  courseSlugs: string[];
}

export interface LearnCoursePrerequisite {
  courseSlug: string;
  mode: "hard" | "soft";
  requiredQuizIds?: string[];
  minQuizScore?: number;
  minCompletedPct?: number;
  fastTrackQuizScore?: number;
  summary?: string;
}

export type LearnQuizRole = "pretest" | "eval" | "final";

export interface PrerequisiteCheckCriterion {
  id: string;
  label: string;
  met: boolean;
  detail: string;
}

export interface PrerequisiteEvaluation {
  hasPrerequisite: boolean;
  mode: "hard" | "soft" | null;
  satisfied: boolean;
  locked: boolean;
  unlockedByFastTrack: boolean;
  prereqCourseSlug: string | null;
  prereqCourseTitle: string | null;
  summary: string;
  criteria: PrerequisiteCheckCriterion[];
  primaryQuizId: string | null;
}

export interface ItemGateStatus {
  locked: boolean;
  blockedByItemId: string | null;
  blockedByTitle: string | null;
  requiredScore: number | null;
  bestScore: number | null;
}

export const LEARN_FOLDERS_STORAGE_KEY = "ciel_learn_folders_v1";
export const LEARN_QUIZ_SCORES_STORAGE_KEY = "ciel_learn_quiz_scores_v1";

export const DEFAULT_LEARN_FOLDERS: LearnFolder[] = [
  {
    id: "folder-ai-mastery",
    name: "AI Mastery",
    color: "amber",
    courseSlugs: [
      "ai-mastery-nol-ke-mahir",
      "ai-mastery-agent-dan-mcp",
      "orca-ade-multi-agent",
    ],
  },
  {
    id: "folder-saham-trading",
    name: "Saham AS & Trading",
    color: "sage",
    courseSlugs: [
      "investasi-saham-etf-fundamental",
      "trading-teknikal-dan-risiko",
    ],
  },
  {
    id: "folder-fde",
    name: "Forward Deployed Engineer",
    color: "coral",
    courseSlugs: [
      "fde-dasar-field-dan-ai",
      "fde-menengah-eval-dan-production",
    ],
  },
  {
    id: "folder-jaringan-komputer",
    name: "Jaringan & Infrastruktur",
    color: "neutral",
    courseSlugs: [
      "jaringan-dasar-kabel-lan-dan-ip",
      "jaringan-menengah-protokol-debug-dan-cloud",
    ],
  },
  {
    id: "folder-hardware-pc",
    name: "Hardware & Rakit PC",
    color: "amber",
    courseSlugs: [
      "rakit-pc-1-fondasi-komponen-dan-spesifikasi",
      "rakit-pc-2-desktop-periferal-dan-wishlist",
    ],
  },
];

const VALID_FOLDER_COLORS = new Set<LearnFolderColorPreset>([
  "amber",
  "sage",
  "coral",
  "neutral",
]);

export function isValidHexColor(raw: string): boolean {
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw.trim());
}

export function normalizeHexColor(raw: string): `#${string}` | null {
  const s = raw.trim();
  const short = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/.exec(s);
  if (short) {
    return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toUpperCase() as `#${string}`;
  }
  const full = /^#([0-9a-fA-F]{6})$/.exec(s);
  if (full) {
    return `#${full[1]}`.toUpperCase() as `#${string}`;
  }
  return null;
}

export function normalizeFolderColor(raw: unknown): LearnFolderColor {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (VALID_FOLDER_COLORS.has(trimmed as LearnFolderColorPreset)) {
      return trimmed as LearnFolderColorPreset;
    }
    const hex = normalizeHexColor(trimmed);
    if (hex) return hex;
  }
  return "amber";
}

function makeFolderId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
  const rand = Math.random().toString(36).slice(2, 6);
  return `folder-${base || "custom"}-${rand}`;
}

export function getDefaultLearnFolders(): LearnFolder[] {
  return DEFAULT_LEARN_FOLDERS.map((f) => ({
    ...f,
    courseSlugs: [...f.courseSlugs],
  }));
}

export function sanitizeLearnFolders(raw: unknown): LearnFolder[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const assignedSlugs = new Set<string>();
  const result: LearnFolder[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as {
      id?: unknown;
      name?: unknown;
      color?: unknown;
      courseSlugs?: unknown;
    };
    const name = typeof obj.name === "string" ? obj.name.trim().slice(0, 48) : "";
    if (!name) continue;

    let id =
      typeof obj.id === "string" && obj.id.trim().length > 0
        ? obj.id.trim().slice(0, 64)
        : makeFolderId(name);
    if (seenIds.has(id)) {
      id = makeFolderId(name);
    }
    seenIds.add(id);

    const slugSet = new Set<string>();
    if (Array.isArray(obj.courseSlugs)) {
      for (const s of obj.courseSlugs) {
        if (typeof s === "string") {
          const cleanSlug = s.trim();
          if (cleanSlug.length > 0 && !assignedSlugs.has(cleanSlug)) {
            slugSet.add(cleanSlug);
            assignedSlugs.add(cleanSlug);
          }
        }
      }
    }

    result.push({
      id,
      name,
      color: normalizeFolderColor(obj.color),
      courseSlugs: Array.from(slugSet),
    });
  }

  return result;
}

export function upsertLearnFolder(
  folders: LearnFolder[],
  input: {
    id?: string;
    name: string;
    color: LearnFolderColor;
    courseSlugs: string[];
  },
  opts: { allowMove?: boolean } = {}
): LearnFolder[] {
  const name = input.name.trim().slice(0, 48);
  if (!name) return folders;
  const color = normalizeFolderColor(input.color);
  const dedupedSlugs = Array.from(
    new Set(input.courseSlugs.map((s) => s.trim()).filter(Boolean))
  );
  const isEditing = Boolean(input.id && folders.some((f) => f.id === input.id));

  const ownedByOther = new Set<string>();
  for (const f of folders) {
    if (isEditing && f.id === input.id) continue;
    for (const s of f.courseSlugs) ownedByOther.add(s);
  }

  const cleanSlugs = opts.allowMove
    ? dedupedSlugs
    : dedupedSlugs.filter((s) => !ownedByOther.has(s));
  const moveSet = opts.allowMove ? new Set(cleanSlugs) : null;

  const baseFolders = moveSet
    ? folders.map((f) =>
        isEditing && f.id === input.id
          ? f
          : { ...f, courseSlugs: f.courseSlugs.filter((s) => !moveSet.has(s)) }
      )
    : folders;

  if (isEditing) {
    return baseFolders.map((f) =>
      f.id === input.id ? { ...f, name, color, courseSlugs: cleanSlugs } : f
    );
  }

  const existingIds = new Set(baseFolders.map((f) => f.id));
  let nextId = input.id?.trim() || makeFolderId(name);
  while (existingIds.has(nextId)) {
    nextId = makeFolderId(name);
  }

  return [...baseFolders, { id: nextId, name, color, courseSlugs: cleanSlugs }];
}

export function deleteLearnFolder(
  folders: LearnFolder[],
  folderId: string
): LearnFolder[] {
  return folders.filter((f) => f.id !== folderId);
}

/** 1-click exclusive move/remove: each course belongs to at most one folder. */
export function toggleCourseInFolder(
  folders: LearnFolder[],
  folderId: string,
  courseSlug: string
): LearnFolder[] {
  const slug = courseSlug.trim();
  if (!slug) return folders;
  const target = folders.find((f) => f.id === folderId);
  if (!target) return folders;
  const alreadyInTarget = target.courseSlugs.includes(slug);
  return folders.map((f) => {
    const without = f.courseSlugs.filter((s) => s !== slug);
    if (f.id !== folderId) return { ...f, courseSlugs: without };
    return {
      ...f,
      courseSlugs: alreadyInTarget ? without : [...without, slug],
    };
  });
}

export function getFoldersForCourse(
  folders: LearnFolder[],
  courseSlug: string
): LearnFolder[] {
  return folders.filter((f) => f.courseSlugs.includes(courseSlug));
}

export function getUnassignedCourseSlugs(
  allSlugs: string[],
  folders: LearnFolder[]
): string[] {
  const assigned = new Set<string>();
  for (const f of folders) {
    for (const s of f.courseSlugs) assigned.add(s);
  }
  return allSlugs.filter((s) => !assigned.has(s));
}

export function evaluateCoursePrerequisite(params: {
  course: { slug: string; prerequisite?: LearnCoursePrerequisite };
  catalogBySlug: Map<
    string,
    {
      slug: string;
      title: string;
      modulesCount: number;
      reportedTotalModules?: number;
    }
  >;
  completedByCourse: Record<string, string[]>;
  bestQuizScoresByCourse: Record<string, Record<string, number>>;
}): PrerequisiteEvaluation {
  const p = params.course.prerequisite;
  if (!p) {
    return {
      hasPrerequisite: false,
      mode: null,
      satisfied: true,
      locked: false,
      unlockedByFastTrack: false,
      prereqCourseSlug: null,
      prereqCourseTitle: null,
      summary: "",
      criteria: [],
      primaryQuizId: null,
    };
  }

  const prereq = params.catalogBySlug.get(p.courseSlug);
  const prereqTitle = prereq?.title || p.courseSlug;
  const minQuizScore = p.minQuizScore ?? 75;
  const requiredQuizIds = p.requiredQuizIds || [];
  const scoresMap = params.bestQuizScoresByCourse[p.courseSlug] || {};

  const fastTrackMet =
    typeof p.fastTrackQuizScore === "number" &&
    requiredQuizIds.length > 0 &&
    requiredQuizIds.every((qid) => (scoresMap[qid] ?? -1) >= p.fastTrackQuizScore!);

  const criteria: PrerequisiteCheckCriterion[] = [];
  let quizMet = true;

  for (const qid of requiredQuizIds) {
    const best = typeof scoresMap[qid] === "number" ? scoresMap[qid] : null;
    const met = best !== null && best >= minQuizScore;
    if (!met) quizMet = false;
    const bestText = best !== null ? `${best}%` : "Belum dikerjakan";
    criteria.push({
      id: `quiz-${qid}`,
      label: `Lulus Ujian Akhir / Kuis ${qid} (min ${minQuizScore}%)`,
      met,
      detail: `Skor terbaikmu: ${bestText} / target ${minQuizScore}%`,
    });
  }

  let progressMet = true;
  if (typeof p.minCompletedPct === "number" && p.minCompletedPct > 0) {
    const prog = prereq
      ? getCourseProgress(prereq, params.completedByCourse)
      : { done: 0, total: 1, pct: 0 };
    const metDirect = prog.pct >= p.minCompletedPct;
    progressMet = metDirect || fastTrackMet;
    const fastTrackNote =
      typeof p.fastTrackQuizScore === "number"
        ? metDirect
          ? ""
          : fastTrackMet
          ? ` (dibuka via Fast-Track skor >= ${p.fastTrackQuizScore}%)`
          : ` (atau Fast-Track: skor ujian >= ${p.fastTrackQuizScore}%)`
        : "";
    criteria.push({
      id: `progress-${p.courseSlug}`,
      label: `Progress materi minimal ${p.minCompletedPct}%`,
      met: progressMet,
      detail: `Progress: ${prog.done}/${prog.total} (${prog.pct}%) / target ${p.minCompletedPct}%${fastTrackNote}`,
    });
  }

  const satisfied = fastTrackMet || (quizMet && progressMet);
  const locked = p.mode === "hard" && !satisfied;

  return {
    hasPrerequisite: true,
    mode: p.mode,
    satisfied,
    locked,
    unlockedByFastTrack: fastTrackMet,
    prereqCourseSlug: p.courseSlug,
    prereqCourseTitle: prereqTitle,
    summary: p.summary || "",
    criteria,
    primaryQuizId: requiredQuizIds[0] || null,
  };
}

interface GateTrackItem {
  id: string;
  title: string;
  type: string;
  quizRole?: LearnQuizRole;
  gatesFollowing?: boolean;
  passingScore?: number;
}

interface GateTrack {
  id: string;
  title: string;
  items: GateTrackItem[];
}

interface QuizAttemptLike {
  quizId: string;
  scorePct: number;
  passed: boolean;
}

export function evaluateCourseItemGates(
  tracks: GateTrack[],
  attempts: QuizAttemptLike[],
  passingScoresByItemId?: Record<string, number>
): Record<string, ItemGateStatus> {
  const map: Record<string, ItemGateStatus> = {};
  let activeBlocker: {
    itemId: string;
    title: string;
    requiredScore: number;
    bestScore: number | null;
  } | null = null;

  for (const track of tracks) {
    for (const item of track.items) {
      if (activeBlocker) {
        map[item.id] = {
          locked: true,
          blockedByItemId: activeBlocker.itemId,
          blockedByTitle: activeBlocker.title,
          requiredScore: activeBlocker.requiredScore,
          bestScore: activeBlocker.bestScore,
        };
      } else {
        map[item.id] = {
          locked: false,
          blockedByItemId: null,
          blockedByTitle: null,
          requiredScore: null,
          bestScore: null,
        };
      }

      if (item.type === "quiz" && item.gatesFollowing === true) {
        const requiredScore =
          item.passingScore ?? passingScoresByItemId?.[item.id] ?? 75;
        const matchingAttempts = attempts.filter((a) => a.quizId === item.id);
        const bestScore =
          matchingAttempts.length > 0
            ? Math.max(...matchingAttempts.map((a) => a.scorePct))
            : null;
        const passedGate = matchingAttempts.some(
          (a) => a.passed || a.scorePct >= requiredScore
        );
        if (!passedGate && !activeBlocker) {
          activeBlocker = {
            itemId: item.id,
            title: item.title,
            requiredScore,
            bestScore,
          };
        }
      }
    }
  }

  return map;
}

export function pickInitialCourseItem<
  T extends GateTrackItem & { file: string }
>(
  tracks: Array<{ id: string; title: string; items: T[] }>,
  completedModuleIds: string[],
  attempts: QuizAttemptLike[],
  itemGates: Record<string, ItemGateStatus>
): T | null {
  const flat = tracks.flatMap((t) => t.items);
  if (flat.length === 0) return null;

  // 1. If a mandatory gating quiz (pre-test) is not passed yet, always open it first
  const gatingQuiz = flat.find(
    (it) => it.type === "quiz" && it.gatesFollowing === true && !itemGates[it.id]?.locked
  );
  if (gatingQuiz) {
    const req = gatingQuiz.passingScore ?? 75;
    const passed = attempts.some(
      (a) => a.quizId === gatingQuiz.id && (a.passed || a.scorePct >= req)
    );
    if (!passed) return gatingQuiz;
  }

  // 2. If the course starts with a non-blocking diagnostic pre-test and user hasn't started yet
  const first = flat[0];
  if (
    first.type === "quiz" &&
    first.quizRole === "pretest" &&
    completedModuleIds.length === 0 &&
    !attempts.some((a) => a.quizId === first.id)
  ) {
    return first;
  }

  // 3. First uncompleted non-pretest item (unlocked)
  const completedSet = new Set(completedModuleIds);
  const nextLearning = flat.find(
    (it) =>
      !itemGates[it.id]?.locked &&
      it.quizRole !== "pretest" &&
      !completedSet.has(it.id)
  );
  if (nextLearning) return nextLearning;

  // 4. Any uncompleted unlocked item
  const anyUncompleted = flat.find(
    (it) => !itemGates[it.id]?.locked && !completedSet.has(it.id)
  );
  if (anyUncompleted) return anyUncompleted;

  return flat[0];
}
