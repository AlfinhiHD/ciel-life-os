import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { getLearnCatalog } from "../lib/learn.ts";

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
