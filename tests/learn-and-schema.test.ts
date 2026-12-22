import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { normalizePgConnectionString } from "../lib/db.ts";
import {
  generateCourseBundleFromTopic,
  getCourseBundleWithContents,
  getLearnCatalog,
  mergeCatalogEntries,
} from "../lib/learn.ts";
import { parseMarkdownBlocks } from "../lib/learn-markdown.ts";
import { isValidCatalogSortMode, sortCatalogCourses } from "../lib/learn-sort.ts";
import { DEFAULT_EXTERNAL_COURSES } from "../lib/learn-external.ts";
import { extractVideoEmbed, parseClockToSeconds } from "../lib/media-embed.ts";
import {
  evaluateLabChecksDeterministic,
  type LearnLabData,
} from "../lib/learn-lab.ts";
import {
  deleteLearnFolder,
  evaluateCourseItemGates,
  evaluateCoursePrerequisite,
  getDefaultLearnFolders,
  getFoldersForCourse,
  getUnassignedCourseSlugs,
  pickInitialCourseItem,
  sanitizeLearnFolders,
  toggleCourseInFolder,
  upsertLearnFolder,
} from "../lib/learn-progress.ts";
import {
  CHESS_SCENARIOS,
  evaluateUserMoveOpening,
  lookupBookReplies,
  pickBookBotReply,
} from "../lib/chess-openings.ts";
import {
  classifyCpLoss,
  normalizeScoreToWhiteCp,
  parseUciInfoLine,
  selectCalibratedUciMove,
} from "../lib/chess-engine.ts";
import {
  PC_BUILD_TIERS,
  PC_PERIPHERAL_UPGRADES,
  buildBundleWishlistPayload,
  buildWishlistPayload,
  computeBottleneckSimulation,
  computeEdpiMetrics,
  summarizeBuildSelection,
} from "../lib/pc-build-data.ts";

test("db/schema.sql defines health.* and life.* schemas without modifying public.*", () => {
  const sql = fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");
  assert.match(sql, /CREATE SCHEMA IF NOT EXISTS health;/);
  assert.match(sql, /CREATE SCHEMA IF NOT EXISTS life;/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS life\.learning_notes/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS life\.learning_folders/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS life\.chat_messages/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS health\.food_logs/);
  assert.doesNotMatch(sql, /ALTER TABLE public\./i);
  assert.doesNotMatch(sql, /DROP TABLE public\./i);
});

test("getLearnCatalog reads sorted courses and limits voice badge to english-speaking", async () => {
  const catalog = await getLearnCatalog();
  assert.ok(catalog.length >= 3);
  assert.equal(catalog[0].slug, "react-web-apps");
  for (const c of catalog) {
    if (c.slug === "english-speaking") {
      assert.equal(c.voiceDrillNextPhase, true);
    } else {
      assert.equal(c.voiceDrillNextPhase, false);
    }
  }
});

test("extractVideoEmbed and parseClockToSeconds handle YouTube URLs and timestamps", () => {
  assert.equal(parseClockToSeconds("01:40"), 100);
  assert.equal(parseClockToSeconds("01:02:03"), 3723);

  const yt = extractVideoEmbed("https://www.youtube.com/watch?v=Tn6-PIqc4UM&t=48s");
  assert.ok(yt);
  assert.equal(yt.provider, "youtube");
  assert.equal(yt.videoId, "Tn6-PIqc4UM");
  assert.equal(yt.startSeconds, 48);
  assert.match(yt.embedUrl, /https:\/\/www\.youtube\.com\/embed\/Tn6-PIqc4UM.*start=48/);

  const short = extractVideoEmbed("https://youtu.be/n2Fluyr3lbc", 75);
  assert.ok(short);
  assert.equal(short.videoId, "n2Fluyr3lbc");
  assert.equal(short.startSeconds, 75);
});

test("generateCourseBundleFromTopic builds complete multi-module course and quiz", async () => {
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevGroq = process.env.GROQ_API_KEY;
  const prevOr = process.env.OPENROUTER_API_KEY;
  process.env.GEMINI_API_KEY = "";
  process.env.GROQ_API_KEY = "";
  process.env.OPENROUTER_API_KEY = "";

  try {
    const { bundle } = await generateCourseBundleFromTopic({
      topic: "Next.js App Router Caching",
      category: "Frontend",
      level: "Menengah",
      dueDate: "2026-12-20",
      videoUrl: "https://www.youtube.com/watch?v=ZVnjOPwW4ZA",
    });

    assert.equal(bundle.catalog.slug, "next-js-app-router-caching");
    assert.equal(bundle.course.tracks.length, 2);
    const items = bundle.course.tracks.flatMap((t) => t.items);
    assert.equal(items.length, 4);
    assert.equal(items[0].videoUrl, "https://www.youtube.com/watch?v=ZVnjOPwW4ZA");
    assert.ok(bundle.files["modules/1.1-konsep-inti.md"].length > 200);
    const mod11Blocks = parseMarkdownBlocks(bundle.files["modules/1.1-konsep-inti.md"]);
    assert.ok(mod11Blocks.some((b) => b.kind === "analogy"), "Generated module 1.1 includes analogy card");
    assert.ok(mod11Blocks.some((b) => b.kind === "diagram"), "Generated module 1.1 includes inline diagram");
    assert.ok(mod11Blocks.some((b) => b.kind === "table"), "Generated module 1.1 includes comparison table");
    const quiz = JSON.parse(bundle.files["quizzes/2.2-evaluasi.json"]) as {
      passingScore: number;
      questions: unknown[];
    };
    assert.equal(quiz.passingScore, 75);
    assert.equal(quiz.questions.length, 4);

    const merged = mergeCatalogEntries(await getLearnCatalog(), [bundle.catalog]);
    assert.ok(merged.some((c) => c.slug === "next-js-app-router-caching"));
  } finally {
    process.env.GEMINI_API_KEY = prevGemini;
    process.env.GROQ_API_KEY = prevGroq;
    process.env.OPENROUTER_API_KEY = prevOr;
  }
});

test("getCourseBundleWithContents preloads course detail and all item contents", async () => {
  const preloaded = await getCourseBundleWithContents("react-web-apps");
  assert.equal(preloaded.course.slug, "react-web-apps");
  const items = preloaded.course.tracks.flatMap((t) => t.items);
  assert.ok(items.length >= 4);
  for (const item of items) {
    assert.ok(
      typeof preloaded.itemsContent[item.file] === "string" &&
        preloaded.itemsContent[item.file].length > 50,
      `Expected preloaded content for ${item.file}`
    );
  }

  for (const [slug, expectedCount] of [
    ["ai-mastery-nol-ke-mahir", 13],
    ["ai-mastery-agent-dan-mcp", 13],
    ["investasi-saham-etf-fundamental", 10],
    ["trading-teknikal-dan-risiko", 14],
    ["orca-ade-multi-agent", 14],
    ["fde-dasar-field-dan-ai", 12],
    ["fde-menengah-eval-dan-production", 12],
    ["chess-opening-road-to-1200", 14],
    ["jaringan-dasar-kabel-lan-dan-ip", 13],
    ["jaringan-menengah-protokol-debug-dan-cloud", 13],
    ["rakit-pc-1-fondasi-komponen-dan-spesifikasi", 12],
    ["rakit-pc-2-desktop-periferal-dan-wishlist", 9],
  ] as const) {
    const richCourse = await getCourseBundleWithContents(slug);
    assert.equal(richCourse.course.slug, slug);
    const richItems = richCourse.course.tracks.flatMap((t) => t.items);
    assert.equal(richItems.length, expectedCount);
    for (const item of richItems) {
      const content = richCourse.itemsContent[item.file];
      assert.ok(typeof content === "string" && content.length > 50, `Expected content for ${slug}/${item.file}`);
      assert.ok(!/\u2014/.test(content), `${slug}/${item.file} must not contain em-dash`);
      assert.ok(!/notion/i.test(content), `${slug}/${item.file} must not reference Notion`);
      if (item.type === "article") {
        assert.ok(
          Array.isArray(item.sources) && item.sources.length > 0,
          `${slug}/${item.id} article must define verified sources[]`
        );
        for (const src of item.sources) {
          assert.ok(src.title.trim().length > 0 && /^https:\/\//i.test(src.url));
        }
        const blocks = parseMarkdownBlocks(content);
        assert.ok(blocks.some((b) => b.kind === "analogy"), `${slug}/${item.file} includes analogy card`);
        assert.ok(blocks.some((b) => b.kind === "diagram"), `${slug}/${item.file} includes inline diagram`);
        for (const b of blocks) {
          if (b.kind === "image" && b.src.startsWith("/assets/")) {
            const diskPath = path.join(process.cwd(), "public", b.src.replace(/^\//, ""));
            assert.ok(fs.existsSync(diskPath), `Missing image asset ${diskPath} referenced in ${slug}/${item.file}`);
          }
        }
      }
    }
  }

  const allCatalog = await getLearnCatalog();
  for (const entry of allCatalog) {
    const bundle = await getCourseBundleWithContents(entry.slug);
    assert.ok(!/\u2014/.test(JSON.stringify(bundle.course)), `${entry.slug}/course.json must not contain em-dash`);
    for (const item of bundle.course.tracks.flatMap((t) => t.items)) {
      const raw = bundle.itemsContent[item.file];
      assert.ok(!/\u2014/.test(raw), `${entry.slug}/${item.file} must not contain em-dash`);
      assert.ok(!/notion/i.test(raw), `${entry.slug}/${item.file} must not mention Notion`);
    }
  }
});

test("normalizePgConnectionString upgrades require/prefer/verify-ca sslmode to verify-full", () => {
  assert.equal(
    normalizePgConnectionString("postgresql://u:p@ep-host.neon.tech/neondb?sslmode=require"),
    "postgresql://u:p@ep-host.neon.tech/neondb?sslmode=verify-full"
  );
  assert.equal(
    normalizePgConnectionString("postgresql://u:p@ep-host.neon.tech/neondb?uselibpqcompat=true&sslmode=require"),
    "postgresql://u:p@ep-host.neon.tech/neondb?uselibpqcompat=true&sslmode=require"
  );
});

test("parseMarkdownBlocks parses GFM tables, alignments, inline code pipes, and nested lists", async () => {
  const aiCourse = await getCourseBundleWithContents("ai-mastery-nol-ke-mahir");
  const mod21 = aiCourse.itemsContent["modules/2.1-llm-harness-dan-agent.md"];
  const blocks21 = parseMarkdownBlocks(mod21);

  const tableBlock = blocks21.find((b) => b.kind === "table");
  assert.ok(tableBlock && tableBlock.kind === "table");
  assert.deepEqual(tableBlock.headers, ["Komponen", "Peran Analogi", "Contoh Nyata"]);
  assert.equal(tableBlock.rows.length, 3);
  assert.equal(tableBlock.rows[0][0], "**LLM**");
  assert.equal(tableBlock.rows[1][0], "**Harness**");

  const customMd = [
    "Paragraf sebelum tabel",
    "| Key | `A | B` | Total |",
    "| :--- | :---: | ---: |",
    "| alpha \\| 1 | `x | y` | 100 |",
    "",
    "- Induk",
    "  - Anak pertama",
    "  - Anak kedua",
  ].join("\n");

  const blocksCustom = parseMarkdownBlocks(customMd);
  assert.equal(blocksCustom[0].kind, "paragraph");
  assert.equal(blocksCustom[1].kind, "table");
  if (blocksCustom[1].kind === "table") {
    assert.deepEqual(blocksCustom[1].alignments, ["left", "center", "right"]);
    assert.deepEqual(blocksCustom[1].headers, ["Key", "`A | B`", "Total"]);
    assert.deepEqual(blocksCustom[1].rows[0], ["alpha | 1", "`x | y`", "100"]);
  }
  assert.equal(blocksCustom[2].kind, "list");
  if (blocksCustom[2].kind === "list") {
    assert.deepEqual(blocksCustom[2].items, [
      { text: "Induk", children: ["Anak pertama", "Anak kedua"] },
    ]);
  }

  const aiCourse2 = await getCourseBundleWithContents("ai-mastery-agent-dan-mcp");
  const mod33 = aiCourse2.itemsContent["modules/3.3-studi-kasus-hermes-vs-opencode.md"];
  const blocks33 = parseMarkdownBlocks(mod33);
  assert.ok(blocks33.some((b) => b.kind === "image"), "AI Mastery 2 Module 3.3 includes generated illustrations");
  assert.ok(blocks33.some((b) => b.kind === "analogy"), "AI Mastery 2 Module 3.3 includes visual analogy cards");
  assert.ok(blocks33.some((b) => b.kind === "diagram"), "AI Mastery 2 Module 3.3 includes inline workflow diagram");
  assert.ok(blocks33.some((b) => b.kind === "table"), "AI Mastery 2 Module 3.3 includes comparison table");

  assert.ok(DEFAULT_EXTERNAL_COURSES.some((c) => c.platform === "Dicoding" && c.url.includes("/51/")));
  assert.ok(DEFAULT_EXTERNAL_COURSES.some((c) => c.platform === "Dicoding" && c.url.includes("/570/")));
  assert.ok(DEFAULT_EXTERNAL_COURSES.some((c) => c.platform === "Dicoding" && c.url.includes("/261/")));
  assert.ok(DEFAULT_EXTERNAL_COURSES.some((c) => c.platform === "Dicoding" && c.url.includes("/177/")));
  assert.ok(DEFAULT_EXTERNAL_COURSES.some((c) => c.platform === "Udemy" && c.progressPct === 19));
  assert.ok(DEFAULT_EXTERNAL_COURSES.some((c) => c.platform === "AWS / Gratis"));
});

test("parseMarkdownBlocks preserves single newlines and Unicode dividers in chat mode", () => {
  const receipt = [
    "✅ **Siap Tuan, tercatat**",
    "🗓 Hari ini • 20.30 WIB",
    "",
    "🔻 Makan malam — **Rp 31.000**",
    "↳ Makan Pokok • Need • SPayLater",
    "",
    "──────────────",
    "🧾 Saldo SPayLater: **-Rp 61.000**",
    "📉 Sisa hari ini: **Rp 10.060**",
  ].join("\n");

  const chatBlocks = parseMarkdownBlocks(receipt, { preserveLineBreaks: true });
  assert.equal(chatBlocks.length, 4);
  assert.equal(chatBlocks[0].kind, "paragraph");
  if (chatBlocks[0].kind === "paragraph") {
    assert.equal(chatBlocks[0].text, "✅ **Siap Tuan, tercatat**\n🗓 Hari ini • 20.30 WIB");
  }
  assert.equal(chatBlocks[1].kind, "paragraph");
  if (chatBlocks[1].kind === "paragraph") {
    assert.equal(chatBlocks[1].text, "🔻 Makan malam — **Rp 31.000**\n↳ Makan Pokok • Need • SPayLater");
  }
  assert.equal(chatBlocks[2].kind, "divider");
  assert.equal(chatBlocks[3].kind, "paragraph");
  if (chatBlocks[3].kind === "paragraph") {
    assert.equal(chatBlocks[3].text, "🧾 Saldo SPayLater: **-Rp 61.000**\n📉 Sisa hari ini: **Rp 10.060**");
  }

  // Default lesson mode keeps soft-wrap paragraph joining
  const lessonBlocks = parseMarkdownBlocks("Baris satu\nBaris dua");
  assert.equal(lessonBlocks.length, 1);
  if (lessonBlocks[0].kind === "paragraph") {
    assert.equal(lessonBlocks[0].text, "Baris satu Baris dua");
  }
});

test("evaluateLabChecksDeterministic enforces starter modification, JSON syntax, mustNotMatch, and real labs", async () => {
  const sqlCourse = await getCourseBundleWithContents("postgres-neon-sql");
  const sqlLab = JSON.parse(sqlCourse.itemsContent["labs/1.2-health-query-lab.json"]) as LearnLabData;
  assert.equal(evaluateLabChecksDeterministic(sqlLab, sqlLab.starterSql).passed, false);

  const destructiveSql =
    "SELECT COALESCE(SUM(calories), 0)::int AS calories_in, COALESCE(SUM(protein_g), 0) AS protein\nFROM health.food_logs\nJOIN public.users u ON u.id = $1\nWHERE (logged_at AT TIME ZONE 'Asia/Jakarta')::date = CURRENT_DATE;";
  const badSqlRes = evaluateLabChecksDeterministic(sqlLab, destructiveSql);
  assert.equal(badSqlRes.passed, false);
  assert.ok(badSqlRes.items.some((it) => it.label.includes("public.*") && !it.ok));

  const goodSql =
    "SELECT COALESCE(SUM(calories), 0)::int AS calories_in,\n       COALESCE(SUM(protein_g), 0)::numeric(8,1) AS protein_g\nFROM health.food_logs\nWHERE user_id = $1\n  AND (logged_at AT TIME ZONE 'Asia/Jakarta')::date = (NOW() AT TIME ZONE 'Asia/Jakarta')::date;";
  const okSqlRes = evaluateLabChecksDeterministic(sqlLab, goodSql);
  assert.equal(okSqlRes.passed, true);

  const ai1 = await getCourseBundleWithContents("ai-mastery-nol-ke-mahir");
  const promptLab = JSON.parse(ai1.itemsContent["labs/3.4-prompt-audit-lab.json"]) as LearnLabData;
  assert.equal(evaluateLabChecksDeterministic(promptLab, promptLab.starterSql).passed, false);
  const goodPrompt =
    "[Peran]: Copywriter UMKM kuliner. [Konteks]: Toko kue Dapur Manis menjual bolu pandan dan brownies ke ibu muda urban. [Tugas]: Buat kalender konten Instagram 30 hari. [Format]: Tabel 5 kolom dengan caption maksimal 70 kata dan CTA WhatsApp. [Contoh & Batasan]: Gaya santai seperti 'Bolu Kangen Mama'; jangan mengarang harga promo atau memakai kata klise.";
  assert.equal(evaluateLabChecksDeterministic(promptLab, goodPrompt).passed, true);

  const ai2 = await getCourseBundleWithContents("ai-mastery-agent-dan-mcp");
  const mcpLab = JSON.parse(ai2.itemsContent["labs/2.3-antigravity-mcp-skill-lab.json"]) as LearnLabData;
  assert.equal(evaluateLabChecksDeterministic(mcpLab, "{ bad json").passed, false);
  const goodMcp = JSON.stringify(
    {
      mcpServers: {
        "tradingview-official": { url: "https://mcp.tradingview.com/mcp" },
        "tradingmcp-local": { command: "uvx", args: ["tradingmcp"] },
      },
    },
    null,
    2
  );
  assert.equal(evaluateLabChecksDeterministic(mcpLab, goodMcp).passed, true);

  const orca = await getCourseBundleWithContents("orca-ade-multi-agent");
  const soulLab = JSON.parse(orca.itemsContent["labs/4.3-rancang-soul-bot-lab.json"]) as LearnLabData;
  assert.equal(evaluateLabChecksDeterministic(soulLab, soulLab.starterSql).passed, false);
  const goodSoul = [
    "# SOUL.md - BugGuard",
    "- Target repo: ciel-web, trigger hanya dari tiket Linear berlabel bug.",
    "- Wajib spawn worker di Git worktree terpisah dan buka Pull Request (PR); dilarang keras push langsung ke main.",
    "- Matikan Full Access pada channel #general dan minta izin manual sebelum menyentuh .env.",
    "- Setelah PR dibuat, perbarui MEMORY.md dengan akar masalah & command tes; gunakan model flagship untuk investigasi dan fallback multi-akun bila kuota limit habis.",
  ].join("\n");
  assert.equal(evaluateLabChecksDeterministic(soulLab, goodSoul).passed, true);

  const fde1 = await getCourseBundleWithContents("fde-dasar-field-dan-ai");
  const fde1Lab = JSON.parse(fde1.itemsContent["labs/3.3-lab-scoping-dan-rag-klien.json"]) as LearnLabData;
  assert.equal(evaluateLabChecksDeterministic(fde1Lab, fde1Lab.starterSql).passed, false);
  const goodFde1 = JSON.stringify(
    {
      engagementName: "Distributor Alkes Copilot Fase 1",
      systemOfRecord: "Database ERP on-prem klien via Read-Only API Adapter",
      phase1Scope: "Copilot pencarian SOP garansi + cek stok Read-Only dengan Human-in-the-Loop",
      outOfScope: ["Write-back order otomatis ke ERP"],
      ingestionPipeline: {
        ocrEnabled: true,
        deduplication: "checksum hash + updated_at version filtering",
        aclMetadataField: "allowed_roles",
      },
      retrievalArchitecture: {
        unstructuredDocs: "Hybrid Search (BM25 + Dense Vector) + Cross-Encoder Reranker",
        exactStockAndPrice: "Text-to-SQL / Read-Only API ke ERP",
      },
      securityControls: ["RBAC pre-filtering", "BOLA tenant check", "Private VPC"],
    },
    null,
    2
  );
  assert.equal(evaluateLabChecksDeterministic(fde1Lab, goodFde1).passed, true);

  const fde2 = await getCourseBundleWithContents("fde-menengah-eval-dan-production");
  const fde2Lab = JSON.parse(fde2.itemsContent["labs/4.1-lab-eval-guardrail-inference.json"]) as LearnLabData;
  assert.equal(evaluateLabChecksDeterministic(fde2Lab, fde2Lab.starterSql).passed, false);
  const goodFde2 = JSON.stringify(
    {
      serviceName: "Asisten Klaim Asuransi Prod",
      evalPipeline: {
        goldenDatasetMinCases: 45,
        retrievalMetric: "Recall@5 & MRR",
        generationMetric: "Faithfulness & Citation Accuracy",
        ciRegressionGate: true,
      },
      securityAndGuardrails: {
        piiRedaction: true,
        promptInjectionDefense: "Untrusted data isolation + input/output guardrail + allowlist egress",
        writeActionPolicy: "Human-in-the-Loop Approval + Least Privilege",
      },
      inferenceAndGateway: {
        gatewayEnabled: true,
        staticPrefixPromptCaching: true,
        fallbackModel: "claude-sonnet-fallback-vpc",
        optimizationTech: ["LLM Routing", "vLLM PagedAttention", "FP8 Quantization"],
      },
      releaseAndDay2: {
        rolloutStrategy: "Shadow Deployment 7 hari -> Canary 10% -> UAT",
        killSwitchEnabled: true,
      },
    },
    null,
    2
  );
  assert.equal(evaluateLabChecksDeterministic(fde2Lab, goodFde2).passed, true);

  const chessCourse = await getCourseBundleWithContents("chess-opening-road-to-1200");
  const whiteLab = JSON.parse(chessCourse.itemsContent["labs/2.4-drill-branching-white-lab.json"]) as LearnLabData;
  assert.equal(evaluateLabChecksDeterministic(whiteLab, whiteLab.starterSql).passed, false);
  const goodWhite = [
    "Mode: Drill Cabang Opening",
    "Warna: Putih | Repertoar: danish",
    "Skenario selesai (1): danish-accepted",
    "PGN: 1. e4 e5 2. d4 exd4 3. c3 dxc3 4. Bc4 cxb2 5. Bxb2 d6 6. Nf3",
  ].join("\n");
  assert.equal(evaluateLabChecksDeterministic(whiteLab, goodWhite).passed, true);

  const blackLab = JSON.parse(chessCourse.itemsContent["labs/3.4-drill-branching-black-lab.json"]) as LearnLabData;
  assert.equal(evaluateLabChecksDeterministic(blackLab, blackLab.starterSql).passed, false);
  const goodBlack = [
    "Mode: Drill Cabang Opening",
    "Warna: Hitam | Repertoar: caro-kann",
    "Skenario selesai (1): caro-advance",
    "PGN: 1. e4 c6 2. d4 d5 3. e5 Bf5 4. Nf3 e6 5. Be2 c5",
  ].join("\n");
  assert.equal(evaluateLabChecksDeterministic(blackLab, goodBlack).passed, true);

  const sparLab = JSON.parse(chessCourse.itemsContent["labs/4.2-hands-on-sparring-bot-lab.json"]) as LearnLabData;
  assert.equal(evaluateLabChecksDeterministic(sparLab, sparLab.starterSql).passed, false);
  const goodSpar = [
    "Mode: Sparring Bot (1000 Elo)",
    "Warna: Putih | Repertoar: danish",
    "Statistik: 6 langkah user | Akurasi 83% | Kurang Tepat: 1 | Blunder: 0",
    "Eval akhir: +0.7",
    "PGN: 1. e4 e5 2. d4 exd4 3. c3 dxc3 4. Bc4 cxb2 5. Bxb2 Nf6 6. Nf3",
  ].join("\n");
  assert.equal(evaluateLabChecksDeterministic(sparLab, goodSpar).passed, true);

  const net1 = await getCourseBundleWithContents("jaringan-dasar-kabel-lan-dan-ip");
  const net1Lab = JSON.parse(net1.itemsContent["labs/3.4-lab-audit-kabel-wifi-subnet.json"]) as LearnLabData;
  assert.equal(evaluateLabChecksDeterministic(net1Lab, net1Lab.starterSql).passed, false);
  const goodNet1 = JSON.stringify(
    {
      auditName: "Audit Fisik & IP Rumah/Kantor Kecil",
      cableAndPortFix: {
        recommendedCable: "Cat6 tembaga murni",
        pinoutStandard: "T568B (8 pin utuh)",
        laptopLinkCause: "Port LAN3 AP hanya FE 100 Mbps atau salah satu pin 4/5/7/8 putus",
      },
      fiberGponCheck: {
        measuredRxDbm: -25.69,
        status: "rawan",
        classBSensitivityLimitDbm: -27,
        action: "Luruskan tekukan tajam patchcord SC/APC hijau dan eskalasi ke ISP jika tetap rendah",
      },
      wifiAndApFix: {
        ont24GhzChannel: 1,
        ap24GhzChannel: 6,
        channelWidthMhz: 20,
        apDhcpv4Enabled: false,
        apDhcpv6Enabled: false,
      },
      vlsmSubnets: {
        staff100Hosts: "10.20.0.0/25",
        servers50Hosts: "10.20.0.128/26",
        routerLink2Hosts: "10.20.0.192/30",
      },
    },
    null,
    2
  );
  assert.equal(evaluateLabChecksDeterministic(net1Lab, goodNet1).passed, true);

  const net2 = await getCourseBundleWithContents("jaringan-menengah-protokol-debug-dan-cloud");
  const net2Lab = JSON.parse(net2.itemsContent["labs/4.3-lab-diagnosa-insiden-dan-vpc.json"]) as LearnLabData;
  assert.equal(evaluateLabChecksDeterministic(net2Lab, net2Lab.starterSql).passed, false);
  const goodNet2 = JSON.stringify(
    {
      incidentRunbook: {
        rootCauseSummary: "Kongesti dan packet loss pada backbone IPv4 ISP, sedangkan jalur Native IPv6 normal",
        diagnosticCommands: ["ping -f -l 1452 1.1.1.1", "tracert -d 1.1.1.1", "Resolve-DnsName youtube.com -Type AAAA", "curl.exe -4/-6"],
        effectiveIpv4Mtu: 1480,
        ipv4BypassWorkaround: "Cloudflare WARP protokol MASQUE lewat tunnel IPv6",
        apRemediation: {
          channel24Ghz: 6,
          widthMhz: 20,
          dhcpv6Enabled: false,
        },
      },
      cloudArchitecture: {
        vpcCidr: "10.20.0.0/16",
        publicSubnet: {
          cidr: "10.20.1.0/24",
          components: ["IGW (Internet Gateway)", "ALB Load Balancer", "NAT Gateway"],
        },
        privateSubnet: {
          cidr: "10.20.2.0/24",
          outboundRouteTarget: "NAT Gateway",
          dbPortOnlyFromApp: 5432,
        },
        kubernetes: {
          externalRouter: "Ingress Controller",
          stableDiscovery: "Service + CoreDNS",
          cniPlugin: "Cilium (eBPF)",
          zeroTrustEncryption: "mTLS (Istio / Envoy)",
        },
      },
    },
    null,
    2
  );
  assert.equal(evaluateLabChecksDeterministic(net2Lab, goodNet2).passed, true);
});

test("chess opening scenarios, inline article moves, stockfish assets, and engine helpers are valid", async () => {
  // Verify Stockfish WASM + Chess Cover exist on disk
  assert.ok(fs.existsSync(path.join(process.cwd(), "public", "stockfish", "stockfish-19-lite-single.js")));
  assert.ok(fs.existsSync(path.join(process.cwd(), "public", "stockfish", "stockfish-19-lite-single.wasm")));
  assert.ok(fs.existsSync(path.join(process.cwd(), "public", "assets", "learn-chess-cover.svg")));

  // Verify every scenario sequence in CHESS_SCENARIOS plays cleanly
  for (const sc of CHESS_SCENARIOS) {
    const g = new Chess();
    for (const step of sc.steps) {
      assert.ok(g.move(step.san), `Illegal step ${step.san} in scenario ${sc.id}`);
    }
  }

  // Verify every ```chess block inside the chess course contains valid SAN moves
  const chessCourse = await getCourseBundleWithContents("chess-opening-road-to-1200");
  for (const [file, raw] of Object.entries(chessCourse.itemsContent)) {
    if (!file.endsWith(".md")) continue;
    for (const block of parseMarkdownBlocks(raw)) {
      if (block.kind === "code" && block.lang === "chess") {
        const movesLine = block.code.split(/\r?\n/).find((l) => /^moves\s*:/i.test(l.trim()));
        assert.ok(movesLine, `Expected moves: line in chess block of ${file}`);
        const g = new Chess();
        const tokens = movesLine!.replace(/^moves\s*:/i, "").trim().split(/\s+/);
        for (const san of tokens) {
          assert.ok(g.move(san), `Illegal SAN '${san}' in ${file}`);
        }
      }
    }
  }

  // Test Caro-Kann early e6 warning & Danish theory praise
  const gAdvance = new Chess();
  for (const m of ["e4", "c6", "d4", "d5", "e5"]) gAdvance.move(m);
  const earlyE6 = evaluateUserMoveOpening({
    fenBefore: gAdvance.fen(),
    sanPlayed: "e6",
    userSide: "black",
    repertoire: "caro-kann",
    plyCountBefore: 5,
  });
  assert.equal(earlyE6.quality, "principle-warning");

  const goodBf5 = evaluateUserMoveOpening({
    fenBefore: gAdvance.fen(),
    sanPlayed: "Bf5",
    userSide: "black",
    repertoire: "caro-kann",
    plyCountBefore: 5,
  });
  assert.equal(goodBf5.quality, "theory");

  const gDanish = new Chess();
  for (const m of ["e4", "e5", "d4", "exd4"]) gDanish.move(m);
  assert.ok(lookupBookReplies(gDanish.fen()).some((r) => r.san === "c3"));
  const botOpening = pickBookBotReply({
    fen: new Chess().fen(),
    repertoire: "caro-kann",
    style: "varied",
    moveNumber: 1,
  });
  assert.equal(botOpening?.san, "e4");

  // Engine UCI score normalization (Black POV -> White POV)
  const parsed = parseUciInfoLine("info depth 10 multipv 1 score cp 65 pv e7e5 g1f3");
  assert.ok(parsed);
  assert.equal(parsed!.multipv, 1);
  assert.deepEqual(normalizeScoreToWhiteCp(65, "b", false), { evalCp: -65, mate: null });
  assert.equal(classifyCpLoss(35, false), "Bagus");
  assert.equal(classifyCpLoss(320, false), "Blunder");

  const calibrated = selectCalibratedUciMove(
    [
      { multipv: 1, uciMove: "e2e4", evalCp: 40, mate: null, pvMoves: ["e2e4"] },
      { multipv: 2, uciMove: "d2d4", evalCp: 25, mate: null, pvMoves: ["d2d4"] },
    ],
    "w",
    1200,
    0.1
  );
  assert.equal(calibrated, "e2e4");
});

test("sortCatalogCourses sorts by due date, alphabet, progress, and hours deterministically", () => {
  const sample = [
    {
      slug: "b-course",
      title: "Backend Postgres",
      dueDate: "2026-12-25",
      estimatedHours: 8,
      modulesCount: 10,
    },
    {
      slug: "a-course",
      title: "Algorithms Dasar",
      dueDate: "2026-12-20",
      estimatedHours: 4,
      modulesCount: 4,
    },
    {
      slug: "z-course",
      title: "Zero Cost Deploy",
      dueDate: "2026-12-18",
      estimatedHours: 6,
      modulesCount: 5,
    },
  ];
  const completed = {
    "b-course": ["1", "2", "3", "4", "5", "6", "7", "8"], // 80%
    "a-course": ["1"], // 25%
    "z-course": [], // 0%
  };

  assert.equal(isValidCatalogSortMode("az"), true);
  assert.equal(isValidCatalogSortMode("invalid"), false);

  assert.deepEqual(
    sortCatalogCourses(sample, "due", completed).map((c) => c.slug),
    ["z-course", "a-course", "b-course"]
  );
  assert.deepEqual(
    sortCatalogCourses(sample, "az", completed).map((c) => c.slug),
    ["a-course", "b-course", "z-course"]
  );
  assert.deepEqual(
    sortCatalogCourses(sample, "za", completed).map((c) => c.slug),
    ["z-course", "b-course", "a-course"]
  );
  assert.deepEqual(
    sortCatalogCourses(sample, "progress_desc", completed).map((c) => c.slug),
    ["b-course", "a-course", "z-course"]
  );
  assert.deepEqual(
    sortCatalogCourses(sample, "progress_asc", completed).map((c) => c.slug),
    ["z-course", "a-course", "b-course"]
  );
  assert.deepEqual(
    sortCatalogCourses(sample, "hours_asc", completed).map((c) => c.slug),
    ["a-course", "z-course", "b-course"]
  );
});

test("all 15 courses include 0.1 pretest, hard prerequisite gating, and synced snapshot", async () => {
  const catalog = await getLearnCatalog();
  assert.equal(catalog.length, 15);

  const hardPart2Slugs = new Set([
    "ai-mastery-agent-dan-mcp",
    "trading-teknikal-dan-risiko",
    "fde-menengah-eval-dan-production",
    "jaringan-menengah-protokol-debug-dan-cloud",
  ]);

  for (const entry of catalog) {
    const bundle = await getCourseBundleWithContents(entry.slug);
    const flat = bundle.course.tracks.flatMap((t) => t.items);
    const first = flat[0];
    assert.ok(first, `${entry.slug} must have first item`);
    assert.equal(first.id, "0.1", `${entry.slug} must start with 0.1 pretest`);
    assert.equal(first.type, "quiz", `${entry.slug}/0.1 must be quiz`);
    assert.equal(first.quizRole, "pretest", `${entry.slug}/0.1 must declare quizRole pretest`);

    const quizJson = JSON.parse(bundle.itemsContent[first.file]) as {
      quizRole?: string;
      questions: Array<{ options: string[]; correctIndex: number }>;
    };
    assert.equal(quizJson.quizRole, "pretest");
    assert.ok(quizJson.questions.length >= 4, `${entry.slug}/0.1 must have >= 4 questions`);

    if (hardPart2Slugs.has(entry.slug)) {
      assert.equal(entry.prerequisite?.mode, "hard", `${entry.slug} must require hard prerequisite`);
      assert.equal(bundle.course.prerequisite?.mode, "hard");
      assert.equal(first.gatesFollowing, true, `${entry.slug}/0.1 must gate following lessons`);
      assert.equal(
        first.reviewCourseSlug,
        entry.prerequisite?.courseSlug,
        `${entry.slug}/0.1 reviewCourseSlug must match prerequisite`
      );
    } else {
      assert.equal(first.gatesFollowing, false, `${entry.slug}/0.1 must be non-blocking diagnostic`);
    }
  }

  // Snapshot catalog matches ../ciel-learn/catalog.json counts & prerequisites
  const snapshotRaw = fs.readFileSync(
    path.join(process.cwd(), "content", "ciel-learn-snapshot", "catalog.json"),
    "utf8"
  );
  const localRaw = fs.readFileSync(
    path.resolve(process.cwd(), "../ciel-learn/catalog.json"),
    "utf8"
  );
  const snapshotCatalog = JSON.parse(snapshotRaw) as {
    courses: Array<{ slug: string; modulesCount: number; tracksCount: number; prerequisite?: unknown }>;
  };
  const localCatalog = JSON.parse(localRaw) as typeof snapshotCatalog;
  assert.equal(snapshotCatalog.courses.length, localCatalog.courses.length);
  for (const lc of localCatalog.courses) {
    const sc = snapshotCatalog.courses.find((c) => c.slug === lc.slug);
    assert.ok(sc, `Snapshot missing ${lc.slug}`);
    assert.equal(sc!.modulesCount, lc.modulesCount);
    assert.equal(sc!.tracksCount, lc.tracksCount);
    assert.deepEqual(sc!.prerequisite, lc.prerequisite);
  }
});

test("evaluateCoursePrerequisite handles hard, fast-track, and soft prerequisites", () => {
  const catalogBySlug = new Map([
    [
      "ai-1",
      {
        slug: "ai-1",
        title: "AI Mastery 1",
        modulesCount: 10,
        reportedTotalModules: 10,
      },
    ],
  ]);

  // Hard prerequisite unmet (no exam, low progress)
  const locked = evaluateCoursePrerequisite({
    course: {
      slug: "ai-2",
      prerequisite: {
        courseSlug: "ai-1",
        mode: "hard",
        requiredQuizIds: ["3.5"],
        minQuizScore: 75,
        minCompletedPct: 70,
        fastTrackQuizScore: 85,
      },
    },
    catalogBySlug,
    completedByCourse: { "ai-1": ["0.1", "1.1"] },
    bestQuizScoresByCourse: { "ai-1": { "3.5": 60 } },
  });
  assert.equal(locked.locked, true);
  assert.equal(locked.satisfied, false);
  assert.equal(locked.primaryQuizId, "3.5");

  // Hard prerequisite met via quiz >= 75 AND progress >= 70
  const unlockedRegular = evaluateCoursePrerequisite({
    course: {
      slug: "ai-2",
      prerequisite: {
        courseSlug: "ai-1",
        mode: "hard",
        requiredQuizIds: ["3.5"],
        minQuizScore: 75,
        minCompletedPct: 70,
        fastTrackQuizScore: 85,
      },
    },
    catalogBySlug,
    completedByCourse: { "ai-1": ["1", "2", "3", "4", "5", "6", "7"] },
    bestQuizScoresByCourse: { "ai-1": { "3.5": 75 } },
  });
  assert.equal(unlockedRegular.locked, false);
  assert.equal(unlockedRegular.satisfied, true);
  assert.equal(unlockedRegular.unlockedByFastTrack, false);

  // Hard prerequisite met via Fast-Track (>= 85) despite low progress
  const unlockedFast = evaluateCoursePrerequisite({
    course: {
      slug: "ai-2",
      prerequisite: {
        courseSlug: "ai-1",
        mode: "hard",
        requiredQuizIds: ["3.5"],
        minQuizScore: 75,
        minCompletedPct: 70,
        fastTrackQuizScore: 85,
      },
    },
    catalogBySlug,
    completedByCourse: { "ai-1": ["1"] },
    bestQuizScoresByCourse: { "ai-1": { "3.5": 90 } },
  });
  assert.equal(unlockedFast.locked, false);
  assert.equal(unlockedFast.satisfied, true);
  assert.equal(unlockedFast.unlockedByFastTrack, true);

  // Soft prerequisite never locks
  const softUnmet = evaluateCoursePrerequisite({
    course: {
      slug: "orca",
      prerequisite: {
        courseSlug: "ai-1",
        mode: "soft",
        requiredQuizIds: ["3.5"],
        minQuizScore: 75,
      },
    },
    catalogBySlug,
    completedByCourse: {},
    bestQuizScoresByCourse: {},
  });
  assert.equal(softUnmet.mode, "soft");
  assert.equal(softUnmet.satisfied, false);
  assert.equal(softUnmet.locked, false);
});

test("evaluateCourseItemGates and pickInitialCourseItem enforce gating pre-test flow", () => {
  const gatingTracks = [
    {
      id: "track-0",
      title: "Pre-Test",
      items: [
        {
          id: "0.1",
          title: "Pre-Test Wajib",
          type: "quiz",
          quizRole: "pretest" as const,
          gatesFollowing: true,
          passingScore: 75,
          file: "quizzes/0.1.json",
        },
      ],
    },
    {
      id: "track-1",
      title: "Materi",
      items: [
        { id: "1.1", title: "Bab 1", type: "article", file: "modules/1.1.md" },
        { id: "1.2", title: "Bab 2", type: "article", file: "modules/1.2.md" },
      ],
    },
  ];

  const gatesBefore = evaluateCourseItemGates(gatingTracks, [
    { quizId: "0.1", scorePct: 50, passed: false },
  ]);
  assert.equal(gatesBefore["0.1"].locked, false);
  assert.equal(gatesBefore["1.1"].locked, true);
  assert.equal(gatesBefore["1.1"].blockedByItemId, "0.1");
  assert.equal(gatesBefore["1.2"].locked, true);
  assert.equal(pickInitialCourseItem(gatingTracks, ["1.1"], [], gatesBefore)?.id, "0.1");

  const gatesAfter = evaluateCourseItemGates(gatingTracks, [
    { quizId: "0.1", scorePct: 83, passed: true },
  ]);
  assert.equal(gatesAfter["1.1"].locked, false);
  assert.equal(gatesAfter["1.2"].locked, false);
  assert.equal(pickInitialCourseItem(gatingTracks, ["0.1"], [{ quizId: "0.1", scorePct: 83, passed: true }], gatesAfter)?.id, "1.1");

  // Non-blocking diagnostic pretest leaves downstream unlocked
  const diagTracks = [
    {
      id: "track-0",
      title: "Pre-Test Diagnostik",
      items: [
        {
          id: "0.1",
          title: "Diagnostik",
          type: "quiz",
          quizRole: "pretest" as const,
          gatesFollowing: false,
          passingScore: 60,
          file: "quizzes/0.1.json",
        },
      ],
    },
    {
      id: "track-1",
      title: "Materi",
      items: [{ id: "1.1", title: "Bab 1", type: "article", file: "modules/1.1.md" }],
    },
  ];
  const diagGates = evaluateCourseItemGates(diagTracks, []);
  assert.equal(diagGates["1.1"].locked, false);
  assert.equal(pickInitialCourseItem(diagTracks, [], [], diagGates)?.id, "0.1");
  assert.equal(pickInitialCourseItem(diagTracks, ["1.1"], [], diagGates)?.id, "0.1");
  assert.equal(pickInitialCourseItem(diagTracks, [], [{ quizId: "0.1", scorePct: 50, passed: false }], diagGates)?.id, "1.1");
});

test("learn folder CRUD helpers sanitize, deduplicate, toggle, and preserve empty state", () => {
  const defaults = getDefaultLearnFolders();
  assert.equal(defaults.length, 5);
  assert.equal(defaults[0].name, "AI Mastery");
  assert.ok(defaults[0].courseSlugs.includes("ai-mastery-nol-ke-mahir"));
  assert.equal(defaults[4].id, "folder-hardware-pc");
  assert.ok(defaults[4].courseSlugs.includes("rakit-pc-1-fondasi-komponen-dan-spesifikasi"));
  assert.ok(defaults[4].courseSlugs.includes("rakit-pc-2-desktop-periferal-dan-wishlist"));

  const created = upsertLearnFolder(defaults, {
    name: "  Riset Baru  ",
    color: "sage",
    courseSlugs: ["react-web-apps", "react-web-apps", "postgres-neon-sql"],
  });
  assert.equal(created.length, 6);
  const newest = created[5];
  assert.equal(newest.name, "Riset Baru");
  assert.deepEqual(newest.courseSlugs, ["react-web-apps", "postgres-neon-sql"]);

  const updated = upsertLearnFolder(created, {
    id: newest.id,
    name: "Fullstack Core",
    color: "coral",
    courseSlugs: ["react-web-apps"],
  });
  assert.equal(updated.length, 6);
  assert.equal(updated[5].name, "Fullstack Core");
  assert.equal(updated[5].color, "coral");

  const toggledOn = toggleCourseInFolder(updated, newest.id, "english-speaking");
  assert.ok(toggledOn[5].courseSlugs.includes("english-speaking"));
  const toggledOff = toggleCourseInFolder(toggledOn, newest.id, "react-web-apps");
  assert.ok(!toggledOff[5].courseSlugs.includes("react-web-apps"));

  assert.equal(getFoldersForCourse(toggledOff, "english-speaking").length, 1);
  assert.deepEqual(
    getUnassignedCourseSlugs(["react-web-apps", "english-speaking"], toggledOff),
    ["react-web-apps"]
  );

  const deleted = deleteLearnFolder(toggledOff, newest.id);
  assert.equal(deleted.length, 5);

  assert.deepEqual(sanitizeLearnFolders([]), []);
  const sanitized = sanitizeLearnFolders([
    { id: "dup", name: "  A  ", color: "invalid", courseSlugs: ["x", "x", ""] },
    { id: "dup", name: "B", color: "sage", courseSlugs: ["y"] },
    { id: "empty", name: "   ", color: "amber", courseSlugs: ["z"] },
  ]);
  assert.equal(sanitized.length, 2);
  assert.equal(sanitized[0].name, "A");
  assert.equal(sanitized[0].color, "amber");
  assert.deepEqual(sanitized[0].courseSlugs, ["x"]);
  assert.notEqual(sanitized[0].id, sanitized[1].id);

  // Custom hex colors normalized; invalid falls back to amber; duplicates across folders deduped (first wins)
  const hexAndExclusive = sanitizeLearnFolders([
    { id: "f1", name: "Hex 6", color: "#8b5cf6", courseSlugs: ["shared-slug", "only-f1"] },
    { id: "f2", name: "Hex 3", color: "#0f0", courseSlugs: ["shared-slug", "only-f2"] },
    { id: "f3", name: "Bad Color", color: "not-a-color", courseSlugs: ["only-f1", "only-f3"] },
  ]);
  assert.equal(hexAndExclusive[0].color, "#8B5CF6");
  assert.equal(hexAndExclusive[1].color, "#00FF00");
  assert.equal(hexAndExclusive[2].color, "amber");
  assert.deepEqual(hexAndExclusive[0].courseSlugs, ["shared-slug", "only-f1"]);
  assert.deepEqual(hexAndExclusive[1].courseSlugs, ["only-f2"]);
  assert.deepEqual(hexAndExclusive[2].courseSlugs, ["only-f3"]);

  // upsertLearnFolder blocks slugs owned by another folder unless allowMove: true
  const blockedAdd = upsertLearnFolder(hexAndExclusive, {
    name: "New Folder",
    color: "#FF00AA",
    courseSlugs: ["only-f1", "brand-new"],
  });
  assert.deepEqual(blockedAdd[0].courseSlugs, ["shared-slug", "only-f1"]);
  assert.deepEqual(blockedAdd[3].courseSlugs, ["brand-new"]);

  const movedAdd = upsertLearnFolder(
    hexAndExclusive,
    {
      name: "Moved Folder",
      color: "#10B981",
      courseSlugs: ["only-f1", "brand-new"],
    },
    { allowMove: true }
  );
  assert.deepEqual(movedAdd[0].courseSlugs, ["shared-slug"]);
  assert.deepEqual(movedAdd[3].courseSlugs, ["only-f1", "brand-new"]);

  // toggleCourseInFolder performs 1-click exclusive move between folders
  const movedOneClick = toggleCourseInFolder(movedAdd, "f2", "only-f1");
  assert.ok(!movedOneClick[3].courseSlugs.includes("only-f1"));
  assert.ok(movedOneClick[1].courseSlugs.includes("only-f1"));
});

test("parseMarkdownBlocks parses interactive blocks, focal diagram nodes, and networking courses use Dual-Mode visuals", async () => {
  const sampleMd = [
    "```interactive",
    JSON.stringify({
      preset: "net-physical-studio",
      title: "Eksplorasi Fisik Internet",
      subtitle: "Klik simpul untuk detail",
    }),
    "```",
    "",
    "```interactive",
    JSON.stringify({
      mode: "pipeline-explorer",
      title: "Alur Generik",
      config: { nodes: [{ title: "A" }, { title: "B", focal: true }] },
    }),
    "```",
    "",
    "```interactive",
    "{ invalid json }",
    "```",
    "",
    "```diagram",
    "title: Uji Fokus",
    "[Input] -> [focal: Inti] -> [Output]",
    "```",
  ].join("\n");

  const blocks = parseMarkdownBlocks(sampleMd);
  assert.equal(blocks[0].kind, "interactive");
  if (blocks[0].kind === "interactive") {
    assert.equal(blocks[0].spec.preset, "net-physical-studio");
  }
  assert.equal(blocks[1].kind, "interactive");
  if (blocks[1].kind === "interactive") {
    assert.equal(blocks[1].spec.mode, "pipeline-explorer");
  }
  // Malformed JSON safely falls back to code block instead of crashing
  assert.equal(blocks[2].kind, "code");
  assert.equal(blocks[3].kind, "diagram");
  if (blocks[3].kind === "diagram") {
    assert.deepEqual(
      blocks[3].nodes.map((n) => ({ label: n.label, tone: n.tone })),
      [
        { label: "Input", tone: "neutral" },
        { label: "Inti", tone: "primary" },
        { label: "Output", tone: "neutral" },
      ]
    );
  }

  for (const slug of [
    "jaringan-dasar-kabel-lan-dan-ip",
    "jaringan-menengah-protokol-debug-dan-cloud",
  ]) {
    const bundle = await getCourseBundleWithContents(slug);
    const articles = bundle.course.tracks
      .flatMap((t) => t.items)
      .filter((it) => it.type === "article");
    assert.equal(articles.length, 9, `${slug} must have 9 articles`);

    for (const art of articles) {
      const md = bundle.itemsContent[art.file];
      assert.ok(!/\u2014/.test(md), `${slug}/${art.file} must not contain em-dash`);
      assert.ok(!/notion/i.test(md), `${slug}/${art.file} must not reference Notion`);
      const parsed = parseMarkdownBlocks(md);
      assert.ok(
        parsed.some((b) => b.kind === "interactive"),
        `${slug}/${art.file} must include at least 1 interactive block`
      );
      for (const b of parsed) {
        if (b.kind === "image") {
          assert.ok(
            !b.src.endsWith(".svg"),
            `${slug}/${art.file} must not reference obsolete SVG: ${b.src}`
          );
          if (b.src.startsWith("/assets/")) {
            const diskPath = path.join(process.cwd(), "public", b.src.replace(/^\//, ""));
            assert.ok(fs.existsSync(diskPath), `Missing PNG asset: ${diskPath}`);
            if (b.src.endsWith(".png")) {
              const header = fs.readFileSync(diskPath).subarray(0, 4);
              assert.deepEqual(
                [...header],
                [0x89, 0x50, 0x4e, 0x47],
                `Asset must be a real PNG (not renamed JPEG): ${diskPath}`
              );
            }
          }
        }
      }
    }
  }
});

test("rakit-pc courses use Dual-Mode visuals, real PNG sketchnotes, valid deterministic labs, and no em-dash/Notion", async () => {
  for (const [slug, expectedArticles, labFile, sampleGoodLab] of [
    [
      "rakit-pc-1-fondasi-komponen-dan-spesifikasi",
      7,
      "labs/3.3-lab-audit-kompatibilitas-dan-bottleneck.json",
      JSON.stringify({
        targetMonitor: "1080p 240Hz",
        platformFix: {
          cpu: "AMD Ryzen 5 7500F",
          requiredSocket: "AM5",
          recommendedChipset: "B650M",
          requiredRamType: "DDR5",
          installSlotsForDualChannel: "A2+B2",
        },
        powerAndCoolingCheck: {
          estimatedSystemWatt: 410,
          recommendedPsuWatt: 750,
          psuCertification: "80+ Gold ATX 3.1",
          mustEnableInBios: ["EXPO", "Resizable BAR"],
        },
        bottleneckNote: "RTX 5070 terlalu lega di 1080p 240Hz; lebih seimbang dengan RX 9060 XT atau naik ke 7800X3D.",
        cableTargetPort: "DisplayPort 1.4 ke port GPU",
      }),
    ],
    [
      "rakit-pc-2-desktop-periferal-dan-wishlist",
      5,
      "labs/3.1-lab-rancang-blueprint-pc-dan-periferal.json",
      JSON.stringify({
        existingGearKept: ["Lenovo Legion 24-10 (1080p IPS 240Hz)", "Ajazz AK820 V2 75%"],
        strategy: "LGA1700 DDR4 Sweet Spot",
        pcBuild: {
          cpu: "Intel Core i5-14400F",
          motherboard: "B760M DDR4",
          ram: "32GB DDR4 3200MHz",
          gpu: "RX 9060 XT 16GB",
          ssd: "NVMe Gen4 1TB",
          psuWatt: 750,
          psuRating: "80+ Gold",
          caseType: "Airflow Mesh",
        },
        peripheralUpgrade: {
          chair: "Pexio Hervey Ergonomic Mesh",
          mouse: "VXE R1 Pro PAW3395",
          mouseGrip: "claw",
        },
        firstBootChecklist: ["Colok DP 1.4 ke GPU", "Aktifkan XMP di BIOS", "Set 240Hz di Windows", "Driver resmi"],
      }),
    ],
  ] as const) {
    const bundle = await getCourseBundleWithContents(slug);
    const articles = bundle.course.tracks
      .flatMap((t) => t.items)
      .filter((it) => it.type === "article");
    assert.equal(articles.length, expectedArticles, `${slug} article count mismatch`);

    for (const art of articles) {
      const md = bundle.itemsContent[art.file];
      assert.ok(!/\u2014/.test(md), `${slug}/${art.file} must not contain em-dash`);
      assert.ok(!/notion/i.test(md), `${slug}/${art.file} must not reference Notion`);
      const parsed = parseMarkdownBlocks(md);
      assert.ok(
        parsed.some((b) => b.kind === "interactive"),
        `${slug}/${art.file} must include at least 1 interactive block`
      );
      for (const b of parsed) {
        if (b.kind === "image") {
          assert.ok(!b.src.endsWith(".svg"), `${slug}/${art.file} must not use SVG: ${b.src}`);
          if (b.src.startsWith("/assets/")) {
            const diskPath = path.join(process.cwd(), "public", b.src.replace(/^\//, ""));
            assert.ok(fs.existsSync(diskPath), `Missing PNG asset: ${diskPath}`);
            if (b.src.endsWith(".png")) {
              const header = fs.readFileSync(diskPath).subarray(0, 4);
              assert.deepEqual([...header], [0x89, 0x50, 0x4e, 0x47], `Must be real PNG: ${diskPath}`);
            }
          }
        }
      }
    }

    const labData = JSON.parse(bundle.itemsContent[labFile]) as LearnLabData;
    const failRes = evaluateLabChecksDeterministic(labData, labData.starterSql);
    assert.equal(failRes.passed, false, `${slug}/${labFile} starterSql must fail checks`);
    const passRes = evaluateLabChecksDeterministic(labData, sampleGoodLab);
    assert.equal(
      passRes.passed,
      true,
      `${slug}/${labFile} sample answer failed: ${JSON.stringify(passRes.items.filter((i) => !i.ok))}`
    );
  }
});

test("pc-build-data pure helpers compute bottleneck, eDPI, totals, and sanitized wishlist payloads", () => {
  const cpuHeavy = computeBottleneckSimulation("ryzen-5-5600", "rtx-5070", "1080p-240");
  assert.equal(cpuHeavy.verdict, "cpu-bottleneck");
  assert.ok(cpuHeavy.recommendedPsuWatt >= 750);

  const gpuHeavy = computeBottleneckSimulation("ryzen-7-7800x3d", "rx-6600-xt", "4k-60");
  assert.equal(gpuHeavy.verdict, "gpu-bottleneck");

  const edpiA = computeEdpiMetrics(800, 0.35);
  const edpiB = computeEdpiMetrics(1600, 0.175);
  assert.equal(edpiA.edpi, 280);
  assert.equal(edpiB.edpi, 280);
  assert.equal(edpiA.cmPer360Val, edpiB.cmPer360Val);
  assert.equal(edpiA.category, "Sweet Spot Kompetitif");

  for (const tier of PC_BUILD_TIERS) {
    const defSel = Object.fromEntries(tier.slots.map((s) => [s.slotId, s.defaultOptionId]));
    const summary = summarizeBuildSelection(tier.slots, defSel);
    assert.ok(summary.totalPriceIdr > 10_000_000, `${tier.id} total price must be realistic`);
    assert.ok(summary.totalWatt > 200, `${tier.id} total watt must be positive`);
    assert.ok(summary.recommendedPsuWatt >= 550);

    const bundlePayload = buildBundleWishlistPayload(tier.title, summary);
    assert.equal(bundlePayload.action, "add_wishlist");
    assert.equal(bundlePayload.price, summary.totalPriceIdr);
    assert.ok(bundlePayload.note.length <= 200);
    assert.ok(bundlePayload.url.length <= 300);
  }

  const periphSel = Object.fromEntries(PC_PERIPHERAL_UPGRADES.map((s) => [s.slotId, s.defaultOptionId]));
  const periphSummary = summarizeBuildSelection(PC_PERIPHERAL_UPGRADES, periphSel);
  assert.equal(periphSummary.totalWatt, 0);
  assert.equal(periphSummary.recommendedPsuWatt, 0);
  assert.ok(periphSummary.totalPriceIdr >= 2_000_000);

  const singlePayload = buildWishlistPayload({
    name: "X".repeat(160),
    priceIdr: 850000.4,
    priority: "high",
    note: "N".repeat(250),
    url: `https://example.com/${"a".repeat(320)}`,
  });
  assert.equal(singlePayload.action, "add_wishlist");
  assert.equal(singlePayload.name.length, 120);
  assert.equal(singlePayload.price, 850000);
  assert.equal(singlePayload.note.length, 200);
  assert.equal(singlePayload.url.length, 300);
});
