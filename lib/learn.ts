import fs from "node:fs/promises";
import path from "node:path";
import { generateCielText } from "./ai/provider.ts";
import {
  evaluateLabChecksDeterministic,
  type LabEvaluationResult,
  type LearnLabCheck,
  type LearnLabData,
} from "./learn-lab.ts";
import type {
  LearnCoursePrerequisite,
  LearnQuizRole,
} from "./learn-progress.ts";

export { evaluateLabChecksDeterministic };
export type {
  LabCheckItemResult,
  LabDeterministicResult,
  LabEvaluationResult,
  LearnLabCheck,
  LearnLabData,
} from "./learn-lab.ts";
export type { LearnCoursePrerequisite, LearnQuizRole } from "./learn-progress.ts";

export interface LearnSourceRef {
  title: string;
  url: string;
  type?: "video" | "docs" | "repo" | "filing" | "article";
}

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
  prerequisite?: LearnCoursePrerequisite;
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
  quizRole?: LearnQuizRole;
  gatesFollowing?: boolean;
  passingScore?: number;
  reviewCourseSlug?: string;
  videoUrl?: string;
  timestamps?: Array<{ time: string; label: string; videoUrl?: string }>;
  sources?: LearnSourceRef[];
  diagram?: LearnDiagramSpec;
}

export interface LearnCourseDetail {
  slug: string;
  title: string;
  dueDate: string;
  voiceDrillNextPhase: boolean;
  prerequisite?: LearnCoursePrerequisite;
  tracks: Array<{
    id: string;
    title: string;
    items: LearnTrackItem[];
  }>;
}

export interface LearnQuizData {
  id: string;
  title: string;
  quizRole?: LearnQuizRole;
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

export interface GeneratedCourseBundle {
  catalog: LearnCatalogEntry;
  course: LearnCourseDetail;
  files: Record<string, string>;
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
    const snapshotFile = path.join(
      process.cwd(),
      "content",
      "ciel-learn-snapshot",
      relPath
    );
    try {
      return await fs.readFile(snapshotFile, "utf8");
    } catch {
      const rawBase = (
        process.env.CIEL_LEARN_RAW_BASE ||
        "https://raw.githubusercontent.com/AlfinhiHD/ciel-learn/main"
      ).replace(/\/$/, "");
      const res = await fetch(`${rawBase}/${cleanRel}`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) return res.text();
      throw new Error(`Learn file not found: ${cleanRel}`);
    }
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

export function mergeCatalogEntries(
  base: LearnCatalogEntry[],
  custom: LearnCatalogEntry[]
): LearnCatalogEntry[] {
  const map = new Map<string, LearnCatalogEntry>();
  for (const c of base) map.set(c.slug, c);
  for (const c of custom) map.set(c.slug, c);
  return sortCoursesByDueDate(Array.from(map.values()));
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

export async function getCourseBundleWithContents(slug: string): Promise<{
  course: LearnCourseDetail;
  itemsContent: Record<string, string>;
}> {
  const course = await getCourseDetail(slug);
  const items = course.tracks.flatMap((t) => t.items);
  const uniqueFiles = Array.from(new Set(items.map((it) => it.file).filter(Boolean)));
  const entries = await Promise.all(
    uniqueFiles.map(async (file) => {
      try {
        const text = await getCourseItemContent(slug, file);
        return [file, text] as const;
      } catch {
        return [file, `# Materi belum tersedia\n\nFile \`${file}\` belum ditemukan.`] as const;
      }
    })
  );
  return {
    course,
    itemsContent: Object.fromEntries(entries),
  };
}

export async function tryWriteLocalLearnBundle(
  bundle: GeneratedCourseBundle
): Promise<boolean> {
  try {
    const rootDir = getLocalLearnDir();
    const stat = await fs.stat(rootDir).catch(() => null);
    if (!stat || !stat.isDirectory()) return false;

    const courseDir = path.join(rootDir, "courses", bundle.catalog.slug);
    await fs.mkdir(path.join(courseDir, "modules"), { recursive: true });
    await fs.mkdir(path.join(courseDir, "quizzes"), { recursive: true });

    await fs.writeFile(
      path.join(courseDir, "course.json"),
      JSON.stringify(bundle.course, null, 2),
      "utf8"
    );

    for (const [relFile, content] of Object.entries(bundle.files)) {
      const safeRel = relFile.replace(/^\/+/, "");
      const target = path.join(courseDir, safeRel);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, content, "utf8");
    }

    const catalogPath = path.join(rootDir, "catalog.json");
    const existingRaw = await fs.readFile(catalogPath, "utf8").catch(() => '{"version":1,"courses":[]}');
    const existing = JSON.parse(existingRaw) as { version?: number; courses?: LearnCatalogEntry[] };
    const nextCourses = mergeCatalogEntries(existing.courses || [], [bundle.catalog]);
    await fs.writeFile(
      catalogPath,
      JSON.stringify({ version: existing.version || 1, courses: nextCourses }, null, 2),
      "utf8"
    );
    return true;
  } catch {
    return false;
  }
}

function slugifyTopic(topic: string): string {
  const base = topic
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 38);
  return base || `course-${Date.now().toString(36)}`;
}

function stripJsonFence(text: string): string {
  return text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();
}

function buildDeterministicCourseBundle(input: {
  topic: string;
  category: string;
  level: string;
  dueDate: string;
  videoUrl?: string;
}): GeneratedCourseBundle {
  const slug = slugifyTopic(input.topic);
  const title = input.topic.trim();
  const cleanVideo = (input.videoUrl || "").trim() || undefined;
  const timestamps = cleanVideo
    ? [
        { time: "00:00", label: `Gambaran besar ${title}`, videoUrl: cleanVideo },
        { time: "01:30", label: "Konsep inti & alur kerja", videoUrl: cleanVideo },
      ]
    : undefined;

  const mod11 = `---
id: "1.1"
title: "Konsep Inti & Arsitektur ${title}"
summary: "Memahami fondasi konseptual, alur data, dan alasan arsitektural di balik ${title}."
dueDate: "${input.dueDate}"
---

# Konsep Inti & Arsitektur ${title}

Modul ini membangun model mental yang kokoh sebelum kita menulis implementasi detail untuk **${title}**. Alih-alih langsung menghafal sintaks atau API, fokus utama kita adalah memahami *masalah apa* yang diselesaikan dan *komponen mana* yang memegang tanggung jawab.

## Tujuan Pembelajaran
- Memahami masalah utama yang diselesaikan oleh ${title}.
- Membedakan tanggung jawab antar lapisan (input, proses inti, dan output).
- Mengetahui trade-off umum saat menerapkannya pada aplikasi produksi.

## Gambaran Arsitektur & Analogi

\`\`\`analogi
judul: Memahami ${title} Lewat Gambaran Sehari-hari
scene: brain-tools
konsep: ${title} bekerja dengan memisahkan data sumber (input), aturan proses inti, dan hasil akhir (output) agar sistem mudah dipelihara.
perumpamaan: Bayangkan dapur restoran rapi: bahan mentah masuk meja persiapan, koki memasak sesuai resep di kompor, lalu pramusaji mengantar hidangan jadi ke meja tamu.
inti: Pemisahan peran membuat setiap tahap mudah diuji dan cepat diperbaiki tanpa membongkar seluruh sistem.
\`\`\`

\`\`\`diagram
title: Alur Kerja Dasar ${title}
[Input Tervalidasi] -> [Logika Inti ${title.slice(0, 18)}] -> [Output Siap Pakai]
\`\`\`

Setiap sistem modern memecah kompleksitas dengan memisahkan **sumber kebenaran (source of truth)**, **lapisan transformasi**, dan **lapisan presentasi**:

| Lapisan | Peran Utama | Analogi Dapur |
| --- | --- | --- |
| **Input & Kontrak** | Menjaga bentuk data masuk tetap valid | Cek kualitas bahan mentah sebelum dimasak |
| **Proses Inti** | Menjalankan aturan bisnis secara konsisten | Resep & teknik memasak utama |
| **Output & UI** | Menyajikan hasil dengan state lengkap | Penyajian piring yang rapi ke tamu |

\`\`\`ts
export interface LearningUnit {
  topic: string;
  stage: "konsep" | "praktik" | "evaluasi";
  readyForProduction: boolean;
}

export function buildStudyPlan(topic: string): LearningUnit[] {
  return [
    { topic, stage: "konsep", readyForProduction: false },
    { topic, stage: "praktik", readyForProduction: true },
  ];
}
\`\`\`

> **Catatan Arsitektur:** Selalu validasi batas tanggung jawab tiap modul sejak awal agar kode tidak menumpuk di satu file besar dan mudah dites secara terpisah.

## Poin Saku Catatan (.md)
- Ringkas tujuan utama **${title}** dalam 2 kalimat versimu sendiri.
- Catat satu contoh nyata kasus penggunaan yang paling relevan dengan proyekmu saat ini.
`;

  const mod12 = `---
id: "1.2"
title: "Implementasi Praktis & Pola Terbaik"
summary: "Langkah-langkah penerapan pola kode ${title} yang modular, aman, dan mudah dirawat."
dueDate: "${input.dueDate}"
---

# Implementasi Praktis & Pola Terbaik

Setelah memahami model mentalnya, sekarang kita terapkan **${title}** dengan pola yang aman dari bug umum di proyek nyata.

## Pola Implementasi Terstruktur

\`\`\`analogi
judul: Memisahkan Logika Murni vs Side-Effect
scene: split-paths
konsep: Pisahkan fungsi hitung/validasi murni dari pemanggilan API, database, atau perubahan UI langsung.
perumpamaan: Seperti menghitung total belanja di kalkulator sebelum menekan tombol bayar di mesin kasir. Kalau salah hitung, kamu tidak langsung memotong saldo.
inti: Logika murni mudah diuji berulang kali tanpa takut merusak data nyata.
\`\`\`

\`\`\`diagram
title: Siklus Eksekusi Aman di Produksi
[Validasi Input] -> [Proses Logika Murni] -> [Tangani Sukses / Error Eksplisit]
\`\`\`

1. **Definisikan kontrak data lebih dulu:** Pastikan tipe input, output, dan kondisi error tergambar jelas.
2. **Pisahkan side-effect:** Jangan campur kalkulasi murni dengan I/O jaringan atau mutasi UI langsung.
3. **Jaga jalur error tetap eksplisit:** Kembalikan status yang jelas saat terjadi kegagalan validasi atau koneksi.

\`\`\`ts
export async function executeSafeStep<T>(
  label: string,
  runner: () => Promise<T>
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const data = await runner();
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : \`Gagal menjalankan \${label}\`,
    };
  }
}
\`\`\`

## Jebakan Umum yang Harus Dihindari
- **Over-abstraction terlalu dini:** Buat helper hanya saat pola benar-benar berulang minimal 2-3 kali.
- **State ganda tanpa sinkronisasi:** Simpan satu sumber kebenaran agar UI tidak menampilkan data usang.
- **Melewatkan edge-case kosong/error:** Selalu uji kondisi loading, data kosong, dan input tidak valid.

> **Praktik Langsung:** Buka Saku Catatan di samping, buat 3 item To-Do untuk mempraktikkan bagian tersulit dari bab ini.
`;

  const mod21 = `---
id: "2.1"
title: "Rangkuman & Checklist Penguasaan"
summary: "Intisari menyeluruh ${title} sebelum menguji pemahaman lewat kuis akhir."
dueDate: "${input.dueDate}"
---

# Rangkuman & Checklist Penguasaan

Selamat sudah sampai tahap konsolidasi **${title}**! Gunakan halaman ini sebagai pengingat cepat sebelum mengerjakan Kuis 2.2.

## Checklist Konsep Wajib Nempel

\`\`\`diagram
title: Peta Penguasaan ${title}
[Pahami Analogi & Konsep] -> [Praktik Kode Aman] -> [Lulus Kuis >= 75%]
\`\`\`

- Kamu bisa menjelaskan alur kerja **${title}** dari awal hingga output akhir tanpa melihat catatan.
- Kamu paham trade-off performa, kesederhanaan, dan maintainability.
- Kamu tahu langkah debugging pertama ketika alur ini gagal di produksi.

## Persiapan Kuis Akhir
- Kuis terdiri dari **4 pertanyaan konseptual** dengan skor kelulusan minimum **75%**.
- Jika ada jawaban yang masih ragu, tanyakan ke **Mini-Ciel** di pojok bawah lalu tempel intisarinya ke **Saku Catatan (.md)**.
`;

  const quiz22: LearnQuizData = {
    id: "2.2",
    title: `Kuis Penguasaan ${title}`,
    passingScore: 75,
    durationSeconds: 300,
    cooldownSeconds: 60,
    questions: [
      {
        id: "q1",
        prompt: `Apa fokus terpenting sebelum langsung menulis implementasi kode pada topik "${title}"?`,
        options: [
          "Menambahkan sebanyak mungkin library eksternal lebih dulu",
          "Memahami model mental, batasan masalah, dan alur tanggung jawab antar lapisan",
          "Menulis seluruh logika bisnis dalam satu fungsi tunggal",
        ],
        correctIndex: 1,
        explanation:
          "Model mental yang jelas mencegah over-engineering dan menjaga modul tetap terpisah dengan rapi.",
      },
      {
        id: "q2",
        prompt: "Mengapa pemisahan logika murni dari side-effect (API/DB/DOM) sangat dianjurkan?",
        options: [
          "Agar kode lebih mudah diuji secara deterministik dan minim bug tersembunyi",
          "Supaya ukuran file menjadi lebih panjang",
          "Agar validasi error bisa dilewati",
        ],
        correctIndex: 0,
        explanation:
          "Fungsi murni dapat diuji langsung dengan unit test cepat tanpa dependensi eksternal yang rapuh.",
      },
      {
        id: "q3",
        prompt: "Kapan waktu terbaik memperkenalkan abstraksi atau helper baru dalam pengembangan fitur?",
        options: [
          "Sebelum ada satu pun kode yang bekerja",
          "Saat sebuah pola benar-benar berulang dan parameternya sudah jelas",
          "Di setiap baris tunggal walau hanya dipakai sekali",
        ],
        correctIndex: 1,
        explanation:
          "Mencegah premature abstraction menjaga codebase tetap sederhana, terbaca, dan mudah diubah.",
      },
      {
        id: "q4",
        prompt: "Kondisi apa saja yang wajib ditangani UI selain tampilan sukses?",
        options: [
          "Cukup tampilan sukses karena error jarang terjadi",
          "Loading state, empty state, dan pesan error yang jelas beserta aksi pemulihan",
          "Hanya menyembunyikan seluruh komponen jika API lambat",
        ],
        correctIndex: 1,
        explanation:
          "Aplikasi andal selalu memberi umpan balik jelas pada kondisi loading, kosong, maupun gagal.",
      },
    ],
  };

  const course: LearnCourseDetail = {
    slug,
    title,
    dueDate: input.dueDate,
    voiceDrillNextPhase: input.category === "English Speaking",
    tracks: [
      {
        id: "track-1",
        title: "Fondasi & Implementasi",
        items: [
          {
            id: "1.1",
            title: `Konsep Inti & Arsitektur ${title}`,
            type: "article",
            durationMin: 12,
            dueDate: input.dueDate,
            file: "modules/1.1-konsep-inti.md",
            ...(cleanVideo ? { videoUrl: cleanVideo } : {}),
            ...(timestamps ? { timestamps } : {}),
            diagram: {
              title: `Alur Arsitektur · ${title}`,
              nodes: [
                { id: "input", label: "Input & Kontrak", tone: "info" },
                { id: "core", label: title.slice(0, 22), tone: "primary" },
                { id: "out", label: "Output Tervalidasi", tone: "sage" },
              ],
              edges: [
                ["input", "core"],
                ["core", "out"],
              ],
            },
          },
          {
            id: "1.2",
            title: "Implementasi Praktis & Pola Terbaik",
            type: "article",
            durationMin: 14,
            dueDate: input.dueDate,
            file: "modules/1.2-implementasi-praktis.md",
            ...(cleanVideo ? { videoUrl: cleanVideo } : {}),
            diagram: {
              title: `Pola Aman · ${title}`,
              nodes: [
                { id: "prep", label: "Validasi Input", tone: "info" },
                { id: "exec", label: "Eksekusi Modular", tone: "primary" },
                { id: "guard", label: "Error Handling", tone: "sage" },
              ],
              edges: [
                ["prep", "exec"],
                ["exec", "guard"],
              ],
            },
          },
        ],
      },
      {
        id: "track-2",
        title: "Konsolidasi & Evaluasi",
        items: [
          {
            id: "2.1",
            title: "Rangkuman & Checklist Penguasaan",
            type: "article",
            durationMin: 6,
            dueDate: input.dueDate,
            file: "modules/2.1-rangkuman.md",
          },
          {
            id: "2.2",
            title: `Kuis Penguasaan ${title}`,
            type: "quiz",
            durationMin: 5,
            dueDate: input.dueDate,
            file: "quizzes/2.2-evaluasi.json",
          },
        ],
      },
    ],
  };

  const catalog: LearnCatalogEntry = {
    slug,
    title,
    subtitle: `Kursus terstruktur ${input.level}: konsep inti, implementasi kode, diagram alur, dan kuis evaluasi.`,
    category: input.category,
    level: input.level,
    dueDate: input.dueDate,
    estimatedHours: 4,
    voiceDrillNextPhase: input.category === "English Speaking",
    tracksCount: 2,
    modulesCount: 4,
    reportedTotalModules: 4,
  };

  return {
    catalog,
    course,
    files: {
      "modules/1.1-konsep-inti.md": mod11,
      "modules/1.2-implementasi-praktis.md": mod12,
      "modules/2.1-rangkuman.md": mod21,
      "quizzes/2.2-evaluasi.json": JSON.stringify(quiz22, null, 2),
    },
  };
}

export async function evaluateLabSubmission(input: {
  title: string;
  prompt: string;
  starterSql: string;
  submission: string;
  expectedHints?: string[];
  checks?: LearnLabCheck[];
  byokGeminiKey?: string | null;
}): Promise<{ evaluation: LabEvaluationResult; provider: string }> {
  const deterministic = evaluateLabChecksDeterministic(
    { starterSql: input.starterSql, checks: input.checks },
    input.submission
  );

  const detScore = Math.round((deterministic.passCount / deterministic.total) * 100);
  const failedItems = deterministic.items.filter((it) => !it.ok);
  const passedItems = deterministic.items.filter((it) => it.ok);

  const fallbackEval: LabEvaluationResult = {
    score: detScore,
    passed: detScore >= 75,
    summary:
      failedItems.length === 0
        ? "Struktur jawabanmu sudah memenuhi seluruh kriteria cek cepat."
        : `${deterministic.passCount} dari ${deterministic.total} kriteria struktur terpenuhi. Lengkapi poin yang masih kurang lalu uji ulang.`,
    strengths: passedItems.map((it) => it.label),
    improvements: failedItems.map((it) =>
      it.detail ? `${it.label}: ${it.detail}` : it.label
    ),
    deterministic,
  };

  if (!input.submission.trim()) {
    return { evaluation: fallbackEval, provider: "deterministic" };
  }

  const rubricLines = (input.expectedHints || [])
    .map((h, i) => `${i + 1}. ${h}`)
    .join("\n");
  const detSummary = deterministic.items
    .map((it) => `- [${it.ok ? "OK" : "GAGAL"}] ${it.label}${it.detail ? ` (${it.detail})` : ""}`)
    .join("\n");

  const prompt = `Nilai jawaban latihan lab berikut secara jujur, konstruktif, dan praktis seperti mentor senior.

Judul Lab: ${input.title}
Instruksi Soal: ${input.prompt}

Rubrik Penilaian Wajib:
${rubricLines || "- Memenuhi seluruh instruksi soal secara konkret dan aman."}

Hasil Cek Struktur Deterministik:
${detSummary}

Jawaban Peserta:
\`\`\`
${input.submission.slice(0, 6000)}
\`\`\`

Aturan Penilaian:
- Jika peserta belum mengubah template awal atau banyak kriteria rubrik belum dipenuhi, beri skor di bawah 75 dan jelaskan persis apa yang kurang.
- Gunakan Bahasa Indonesia yang natural dan santai tapi jelas (seperti mentor). DILARANG memakai strip panjang (em-dash). Jangan menyebut Notion.
- Kembalikan HANYA JSON murni valid tanpa teks tambahan:
{
  "score": 85,
  "passed": true,
  "summary": "1-2 kalimat ringkasan penilaian yang konkret",
  "strengths": ["poin yang sudah tepat (maks 3)"],
  "improvements": ["saran perbaikan spesifik jika ada (maks 3)"]
}`;

  try {
    const aiRes = await generateCielText({
      prompt,
      systemInstruction:
        "Kamu adalah mentor teknis senior Ciel Learn yang menilai jawaban lab berdasarkan rubrik objektif. Kembalikan valid JSON murni tanpa em-dash.",
      byokGeminiKey: input.byokGeminiKey,
      maxTokens: 1200,
    });

    if (aiRes.provider === "deterministic") {
      return { evaluation: fallbackEval, provider: "deterministic" };
    }

    const parsed = JSON.parse(stripJsonFence(aiRes.text)) as {
      score?: number;
      passed?: boolean;
      summary?: string;
      strengths?: string[];
      improvements?: string[];
    };

    const rawScore =
      typeof parsed.score === "number" && Number.isFinite(parsed.score)
        ? Math.max(0, Math.min(100, Math.round(parsed.score)))
        : detScore;
    // Cap score when deterministic checks failed so broken JSON/SQL never scores >= 75 unfairly
    const cappedScore = deterministic.passed ? rawScore : Math.min(rawScore, Math.max(detScore, 68));
    const passed = cappedScore >= 75 && deterministic.passed;

    return {
      provider: aiRes.provider,
      evaluation: {
        score: cappedScore,
        passed,
        summary: (parsed.summary || fallbackEval.summary).replace(/\u2014/g, ", "),
        strengths: Array.isArray(parsed.strengths) && parsed.strengths.length > 0
          ? parsed.strengths.slice(0, 4).map((s) => String(s).replace(/\u2014/g, ", "))
          : fallbackEval.strengths,
        improvements: Array.isArray(parsed.improvements)
          ? parsed.improvements.slice(0, 4).map((s) => String(s).replace(/\u2014/g, ", "))
          : fallbackEval.improvements,
        deterministic,
      },
    };
  } catch {
    return { evaluation: fallbackEval, provider: "deterministic" };
  }
}

export async function generateCourseBundleFromTopic(input: {
  topic: string;
  category: string;
  level: string;
  dueDate: string;
  videoUrl?: string;
  byokGeminiKey?: string | null;
}): Promise<{ bundle: GeneratedCourseBundle; provider: string }> {
  const fallback = buildDeterministicCourseBundle(input);
  const prompt = `Buat kurikulum kursus yang faktual, detail, urut dari fundamental dulu baru praktik/studi kasus, kaya analogi sehari-hari, dan penuh ilustrasi visual dalam Bahasa Indonesia yang natural (tidak kaku) untuk topik: "${input.topic}" (Kategori: ${input.category}, Level: ${input.level}).
${input.videoUrl ? `Sertakan referensi video ini: ${input.videoUrl}` : ""}

WAJIB mengikuti aturan Course Architect Ciel:
- Urutan belajar: bangun model mental & fundamental dulu di Modul 1.1, baru masuk ke implementasi praktis/studi kasus & guardrail di Modul 1.2.
- Gaya bahasa: gunakan Bahasa Indonesia seperti mentor praktisi yang santai, jelas, dan langsung ke inti (hindari kalimat terjemahan kaku).
- DILARANG KERAS memakai strip panjang / em-dash ("—") di mana pun (pakai koma, titik dua, tanda kurung, atau tanda hubung "-" biasa untuk kata ulang/rentang).
- Materi wajib faktual & spesifik (jangan mengarang angka/fakta; jika membahas MCP/AI Agent, prioritaskan konfigurasi Google Antigravity \`~/.gemini/config/mcp_config.json\` di samping client lain dan tekankan aturan keamanan \`Needs approval\`).
- Jangan pernah menyebut Notion (gunakan Saku Catatan Materi Ciel .md).
- Soal kuis wajib berbentuk studi kasus / diagnosa masalah / trade-off arsitektur dengan 4 opsi teknis yang sama-sama masuk akal dan panjangnya seimbang (JANGAN buat 3 opsi ngasal dan 1 jawaban paling panjang).
- Di dalam markdown modul 1.1 dan 1.2, SERTAKAN blok visual fenced sesuai standar Dual-Mode (DESIGN.md: anti-pelangi, nol overflow, blok \`\`\`interactive untuk menjelaskan proses/mekanisme, blok \`\`\`analogi, dan blok \`\`\`diagram):
  1) Blok \`\`\`analogi dengan format baris (pilih scene yang maknanya cocok persis; JANGAN pakai \`pipeline\` kecuali membahas prototyping maket->bangun, dan JANGAN pakai \`split-paths\` di luar konteks chat vs IDE):
     judul: ...
     scene: net-cable-backbone | net-utp-pinout | net-gpon-fiber | net-wifi-channels | net-switch-vs-router | net-osi-layers | net-ip-cidr | net-nat-cgnat | net-tcp-vs-udp | net-bgp-routing | net-mtu-packet | net-dns-tls | net-vpn-dualstack | net-cloud-k8s | chess-pillars | chess-danish-battery | chess-danish-risk | chess-caro-bishop | chess-caro-chain | chess-slav-bridge | fde-delta-lifecycle | fde-legacy-wrapper | fde-eval-gate | fde-inference-budget | ai-stairs | ai-brain-harness | ai-layers | ai-cloud-local | ai-trinity | ai-context | ai-prompt-recipe | ai-quota-shield | ai-mcp-bridge | ai-memory-vault | ai-four-organs | ai-three-gate | stocks-basket | stocks-overlap | stocks-spread | stocks-radar | stocks-copilot | stocks-candle | stocks-blueprint | stocks-funnel | stocks-pizza | stocks-stairs | stocks-floor | stocks-river | stocks-sizing | stocks-mirror | stocks-earnings | stocks-blackbox | layers | cloud-device | shield
     konsep: ...
     perumpamaan: ...
     inti: ...
  2) Blok \`\`\`diagram dengan format baris (gunakan awalan \`focal:\` maksimal 1 node untuk titik fokus):
     title: ...
     [Tahap A] -> [focal: Tahap B] -> [Tahap C]
  3) Opsional blok \`\`\`interactive JSON (mode \`pipeline-explorer\`, \`flow-simulator\`, atau \`layer-inspector\`) bila materi menjelaskan mekanisme bertahap.
  4) Minimal 1 tabel perbandingan Markdown (\`| Kolom | ... |\`) di modul 1.1 dan 1.2.

Kembalikan HANYA valid JSON dengan struktur persis berikut (tanpa teks tambahan di luar JSON):
{
  "subtitle": "Ringkasan 1 kalimat menarik tentang apa yang dikuasai dari kursus ini",
  "estimatedHours": 6,
  "diagramTitle": "Judul diagram alur utama",
  "diagramNodes": [
    {"id": "n1", "label": "Tahap 1", "tone": "info"},
    {"id": "n2", "label": "Inti Konsep", "tone": "primary"},
    {"id": "n3", "label": "Produksi", "tone": "sage"}
  ],
  "module1Markdown": "Markdown lengkap >= 260 kata dengan heading ##, minimal 1 blok \`\`\`analogi, 1 blok \`\`\`diagram, 1 tabel perbandingan |...|, daftar bullet, contoh blok kode \`\`\` jika relevan, callout > Catatan, dan bagian Poin Saku Catatan",
  "module2Title": "Judul spesifik Modul 1.2 (implementasi nyata / studi kasus & perbandingan)",
  "module2Markdown": "Markdown lengkap >= 260 kata dengan analogi praktis (\`\`\`analogi), diagram alur (\`\`\`diagram), contoh langkah/kode nyata, jebakan umum (pitfalls), dan latihan praktik",
  "module3Markdown": "Markdown rangkuman padat berisi 1 \`\`\`diagram ringkasan alur + 4 checklist kesiapan sebelum kuis",
  "questions": [
    {
      "id": "q1",
      "prompt": "Pertanyaan studi kasus spesifik topik",
      "options": ["Opsi teknis A", "Opsi teknis B", "Opsi teknis C", "Opsi teknis D"],
      "correctIndex": 0,
      "explanation": "Alasan teknis singkat mengapa opsi tersebut paling tepat"
    }
  ]
}
Pastikan "questions" berisi 5 soal studi kasus akurat spesifik tentang "${input.topic}".`;

  try {
    const aiRes = await generateCielText({
      prompt,
      systemInstruction:
        "Kamu adalah senior curriculum architect seperti Dicoding/Frontend Masters yang ahli menjelaskan topik teknis dengan analogi sederhana dan ilustrasi visual terstruktur. Kembalikan valid JSON murni.",
      byokGeminiKey: input.byokGeminiKey,
      maxTokens: 3600,
    });

    if (aiRes.provider === "deterministic") {
      return { bundle: fallback, provider: "deterministic" };
    }

    const parsed = JSON.parse(stripJsonFence(aiRes.text)) as {
      subtitle?: string;
      estimatedHours?: number;
      diagramTitle?: string;
      diagramNodes?: Array<{ id: string; label: string; tone?: string }>;
      module1Markdown?: string;
      module2Title?: string;
      module2Markdown?: string;
      module3Markdown?: string;
      questions?: LearnQuizData["questions"];
    };

    const next = structuredClone(fallback);
    if (parsed.subtitle?.trim()) {
      next.catalog.subtitle = parsed.subtitle.trim().slice(0, 180);
    }
    if (typeof parsed.estimatedHours === "number" && parsed.estimatedHours > 0) {
      next.catalog.estimatedHours = Math.min(40, Math.round(parsed.estimatedHours));
    }
    if (parsed.diagramNodes && parsed.diagramNodes.length >= 2) {
      const nodes = parsed.diagramNodes.slice(0, 4);
      const edges: Array<[string, string]> = [];
      for (let i = 0; i < nodes.length - 1; i++) {
        edges.push([nodes[i].id, nodes[i + 1].id]);
      }
      next.course.tracks[0].items[0].diagram = {
        title: parsed.diagramTitle || `Arsitektur ${input.topic}`,
        nodes,
        edges,
      };
    }
    if (parsed.module1Markdown && parsed.module1Markdown.trim().length > 100) {
      next.files["modules/1.1-konsep-inti.md"] = parsed.module1Markdown.trim();
    }
    if (parsed.module2Title?.trim()) {
      next.course.tracks[0].items[1].title = parsed.module2Title.trim().slice(0, 90);
    }
    if (parsed.module2Markdown && parsed.module2Markdown.trim().length > 100) {
      next.files["modules/1.2-implementasi-praktis.md"] = parsed.module2Markdown.trim();
    }
    if (parsed.module3Markdown && parsed.module3Markdown.trim().length > 60) {
      next.files["modules/2.1-rangkuman.md"] = parsed.module3Markdown.trim();
    }
    if (
      Array.isArray(parsed.questions) &&
      parsed.questions.length >= 3 &&
      parsed.questions.every((q) => Array.isArray(q.options) && q.options.length >= 2)
    ) {
      const quizObj: LearnQuizData = {
        id: "2.2",
        title: `Kuis ${input.topic}`,
        passingScore: 75,
        durationSeconds: 300,
        cooldownSeconds: 60,
        questions: parsed.questions.slice(0, 5),
      };
      next.files["quizzes/2.2-evaluasi.json"] = JSON.stringify(quizObj, null, 2);
    }

    return { bundle: next, provider: aiRes.provider };
  } catch {
    return { bundle: fallback, provider: "deterministic" };
  }
}

/** Deterministic word-overlap pronunciation/shadowing scorer for English Speaking Voice Drill. */
export function scoreShadowingTranscript(
  expected: string,
  spoken: string
): { accuracyPct: number; matchedWords: string[]; missedWords: string[] } {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s']/g, " ")
      .split(/\s+/)
      .filter(Boolean);

  const expectedWords = norm(expected);
  const spokenSet = new Set(norm(spoken));

  if (expectedWords.length === 0) {
    return { accuracyPct: 0, matchedWords: [], missedWords: [] };
  }

  const matchedWords: string[] = [];
  const missedWords: string[] = [];
  for (const w of expectedWords) {
    if (spokenSet.has(w)) {
      matchedWords.push(w);
    } else {
      missedWords.push(w);
    }
  }
  const accuracyPct = Math.round((matchedWords.length / expectedWords.length) * 100);
  return { accuracyPct, matchedWords, missedWords };
}
