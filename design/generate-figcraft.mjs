import fs from "node:fs";
import path from "node:path";
import { ASSETS, FigBuilder } from "./fig-core.mjs";
import { buildCorePages } from "./pages-core.mjs";
import { buildFinanceAndRestPages } from "./pages-finance-rest.mjs";

const OUT_COMMANDS = "D:\\PERSONAL PROJECT\\ciel\\design\\ciel-commands.json";

function main() {
  for (const [k, p] of Object.entries(ASSETS)) {
    if (!fs.existsSync(p)) throw new Error(`Missing asset ${k}: ${p}`);
  }

  const b = new FigBuilder();
  b.initThemeVariables();

  const homePageId = buildCorePages(b);
  buildFinanceAndRestPages(b);

  b.commands.push({ command: "page.setOpening", params: { id: homePageId } });

  fs.mkdirSync(path.dirname(OUT_COMMANDS), { recursive: true });
  fs.writeFileSync(OUT_COMMANDS, JSON.stringify(b.commands, null, 2), "utf8");
  console.log(`Generated ${b.commands.length} V7 Smooth Mimikyu commands across 11 pages (36 screens) -> ${OUT_COMMANDS}`);
}

main();
