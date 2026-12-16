import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { normalizePgConnectionString } from "../lib/db.ts";
import {
  generateCourseBundleFromTopic,
  getCourseBundleWithContents,
  getLearnCatalog,
  mergeCatalogEntries,
} from "../lib/learn.ts";
import { parseMarkdownBlocks } from "../lib/learn-markdown.ts";
import { DEFAULT_EXTERNAL_COURSES } from "../lib/learn-external.ts";
import { extractVideoEmbed, parseClockToSeconds } from "../lib/media-embed.ts";

test("db/schema.sql defines health.* and life.* schemas without modifying public.*", () => {
  const sql = fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");
  assert.match(sql, /CREATE SCHEMA IF NOT EXISTS health;/);
  assert.match(sql, /CREATE SCHEMA IF NOT EXISTS life;/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS life\.learning_notes/);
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

  const aiCourse = await getCourseBundleWithContents("ai-mastery-nol-ke-mahir");
  assert.equal(aiCourse.course.slug, "ai-mastery-nol-ke-mahir");
  const aiItems = aiCourse.course.tracks.flatMap((t) => t.items);
  assert.equal(aiItems.length, 23);
  for (const item of aiItems) {
    assert.ok(
      typeof aiCourse.itemsContent[item.file] === "string" &&
        aiCourse.itemsContent[item.file].length > 50,
      `Expected preloaded content for ${item.file}`
    );
  }

  for (const [slug, expectedCount] of [
    ["investasi-saham-etf-fundamental", 9],
    ["trading-teknikal-dan-risiko", 13],
  ] as const) {
    const finCourse = await getCourseBundleWithContents(slug);
    assert.equal(finCourse.course.slug, slug);
    const finItems = finCourse.course.tracks.flatMap((t) => t.items);
    assert.equal(finItems.length, expectedCount);
    for (const item of finItems) {
      const content = finCourse.itemsContent[item.file];
      assert.ok(typeof content === "string" && content.length > 50, `Expected content for ${slug}/${item.file}`);
      if (item.type === "article") {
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

  const mod53 = aiCourse.itemsContent["modules/5.3-studi-kasus-hermes-vs-opencode.md"];
  const blocks53 = parseMarkdownBlocks(mod53);
  assert.ok(blocks53.some((b) => b.kind === "image"), "Module 5.3 includes generated illustrations");
  assert.ok(blocks53.some((b) => b.kind === "analogy"), "Module 5.3 includes visual analogy cards");
  assert.ok(blocks53.some((b) => b.kind === "diagram"), "Module 5.3 includes inline workflow diagram");
  assert.ok(blocks53.some((b) => b.kind === "table"), "Module 5.3 includes comparison table");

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
