import fs from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const { Client } = pg;

const rawConnectionString = (
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.DATABASE_URL ||
  ""
).trim();

const connectionString = /uselibpqcompat=true/i.test(rawConnectionString)
  ? rawConnectionString
  : rawConnectionString.replace(
      /([?&]sslmode=)(?:prefer|require|verify-ca)(?=&|$)/i,
      "$1verify-full"
    );

if (!connectionString) {
  console.error("[Ciel DB Migrate] DATABASE_URL_UNPOOLED or DATABASE_URL is required.");
  process.exit(1);
}

const schemaPath = path.join(process.cwd(), "db", "schema.sql");
const sql = await fs.readFile(schemaPath, "utf-8");

const client = new Client({ connectionString });
try {
  await client.connect();
  await client.query(sql);
  const res = await client.query(
    `SELECT table_schema, table_name
     FROM information_schema.tables
     WHERE table_schema IN ('public', 'health', 'life')
     ORDER BY table_schema, table_name`
  );
  console.log("[Ciel DB Migrate] Schemas & tables verified:");
  for (const row of res.rows) {
    console.log(`  - ${row.table_schema}.${row.table_name}`);
  }
} finally {
  await client.end().catch(() => {});
}
