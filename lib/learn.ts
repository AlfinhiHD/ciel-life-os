import fs from "node:fs/promises";
import path from "node:path";

export interface LearnCatalogEntry {
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  level: string;
  dueDate: string;
  estimatedHours: number;
  voiceDrillNextPhase: boolean;
  tracksCount: number;
  modulesCount: number;
  reportedTotalModules?: number;
}

export interface LearnDiagramSpec {
  title: string;
  nodes: Array<{ id: string; label: string; tone?: string }>;
  edges: Array<[string, string]>;
}

export interface LearnTrackItem {
  id: string;
  title: string;
  type: "article" | "quiz" | "lab";
  durationMin: number;
  dueDate?: string;
  file: string;
  timestamps?: Array<{ time: string; label: string; videoUrl?: string }>;
  diagram?: LearnDiagramSpec;
}

export interface LearnCourseDetail {
  slug: string;
  title: string;
  dueDate: string;
  voiceDrillNextPhase: boolean;
  tracks: Array<{
    id: string;
    title: string;
    items: LearnTrackItem[];
  }>;
}

export interface LearnQuizData {
  id: string;
  title: string;
  passingScore: number;
  durationSeconds: number;
  cooldownSeconds: number;
  questions: Array<{
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

function getLocalLearnDir(): string {
  const configured = process.env.CIEL_LEARN_LOCAL_DIR || "../ciel-learn";
  return path.resolve(process.cwd(), configured);
}

async function readLearnFile(relPath: string): Promise<string> {
  const cleanRel = relPath.replace(/\\/g, "/");
  const localFile = path.join(getLocalLearnDir(), relPath);
  try {
    return await fs.readFile(localFile, "utf8");
  } catch {
    const rawBase = (
      process.env.CIEL_LEARN_RAW_BASE ||
      "https://raw.githubusercontent.com/AlfinhiHD/ciel-learn/main"
    ).replace(/\/$/, "");
    try {
      const res = await fetch(`${rawBase}/${cleanRel}`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) return res.text();
    } catch {
      // Fallback to bundled snapshot when GitHub repo is offline or not pushed yet
    }
    const snapshotFile = path.join(
      process.cwd(),
      "content",
      "ciel-learn-snapshot",
      relPath
    );
    return fs.readFile(snapshotFile, "utf8");
  }
}

/** Sort courses ascending by nearest dueDate ("Urut Due Date"). */
export function sortCoursesByDueDate<T extends { dueDate: string }>(
  courses: T[]
): T[] {
  return [...courses].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export async function getLearnCatalog(): Promise<LearnCatalogEntry[]> {
  const raw = await readLearnFile("catalog.json");
  const parsed = JSON.parse(raw) as { courses: LearnCatalogEntry[] };
  return sortCoursesByDueDate(parsed.courses || []);
}

export async function getCourseDetail(slug: string): Promise<LearnCourseDetail> {
  const raw = await readLearnFile(`courses/${slug}/course.json`);
  return JSON.parse(raw) as LearnCourseDetail;
}

export async function getCourseItemContent(
  slug: string,
  relFile: string
): Promise<string> {
  return readLearnFile(`courses/${slug}/${relFile}`);
}
