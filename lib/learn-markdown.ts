export type TableAlignment = "left" | "center" | "right";

export interface LessonListItem {
  text: string;
  children?: string[];
}

export interface LessonDiagramNode {
  id: string;
  label: string;
  tone?: string;
}

export type InteractiveDiagramMode =
  | "pipeline-explorer"
  | "flow-simulator"
  | "layer-inspector";

export interface InteractiveDiagramSpec {
  preset?: string;
  mode?: InteractiveDiagramMode;
  title: string;
  subtitle?: string;
  config?: Record<string, unknown>;
}

export type LessonBlock =
  | { kind: "heading"; level: 1 | 2 | 3 | 4; text: string }
  | { kind: "code"; lang: string; code: string }
  | {
      kind: "diagram";
      title: string;
      nodes: LessonDiagramNode[];
      edges: Array<[string, string]>;
    }
  | { kind: "interactive"; spec: InteractiveDiagramSpec }
  | {
      kind: "analogy";
      title: string;
      scene: string;
      concept: string;
      metaphor: string;
      takeaway?: string;
    }
  | { kind: "callout"; text: string }
  | { kind: "list"; ordered: boolean; items: LessonListItem[] }
  | {
      kind: "table";
      headers: string[];
      alignments: TableAlignment[];
      rows: string[][];
    }
  | { kind: "image"; alt: string; src: string }
  | { kind: "video"; url: string }
  | { kind: "divider" }
  | { kind: "paragraph"; text: string };

/** Split a Markdown table row on unescaped `|` outside backtick code spans. */
export function splitTableCells(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inCode = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "\\" && line[i + 1] === "|") {
      current += "|";
      i += 1;
      continue;
    }
    if (ch === "`") {
      inCode = !inCode;
      current += ch;
      continue;
    }
    if (ch === "|" && !inCode) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());

  if (cells.length > 0 && cells[0] === "") {
    cells.shift();
  }
  if (cells.length > 0 && cells[cells.length - 1] === "") {
    cells.pop();
  }
  return cells;
}

/** Parse GFM table separator line (`| --- | :---: | ---: |`) into column alignments. */
export function parseTableAlignments(line: string): TableAlignment[] | null {
  if (!line.includes("|")) return null;
  const cells = splitTableCells(line);
  if (cells.length === 0) return null;

  const alignments: TableAlignment[] = [];
  for (const cell of cells) {
    if (!/^:?-{1,}:?$/.test(cell)) {
      return null;
    }
    const left = cell.startsWith(":");
    const right = cell.endsWith(":");
    alignments.push(left && right ? "center" : right ? "right" : "left");
  }
  return alignments;
}

function isTableStart(lines: string[], index: number): boolean {
  if (index + 1 >= lines.length) return false;
  const headerLine = lines[index];
  const sepLine = lines[index + 1];
  if (!headerLine.includes("|")) return false;
  const alignments = parseTableAlignments(sepLine);
  if (!alignments) return false;
  return splitTableCells(headerLine).length > 0;
}

function isDividerLine(trimmed: string): boolean {
  return /^[-_*─━═—]{3,}$/.test(trimmed);
}

function isListLine(trimmed: string): boolean {
  return /^(\-|\*|\d+\.)\s+/.test(trimmed);
}

function parseDiagramBlock(
  raw: string
): Extract<LessonBlock, { kind: "diagram" }> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        title?: string;
        nodes?: Array<{ id?: string; label?: string; tone?: string }>;
        edges?: Array<[string, string]>;
      };
      const nodes = (parsed.nodes || [])
        .filter((n) => n && typeof n.label === "string" && n.label.trim())
        .map((n, idx) => ({
          id: (n.id || `n${idx + 1}`).trim(),
          label: n.label!.trim(),
          tone: n.tone,
        }));
      if (nodes.length >= 2) {
        const edges: Array<[string, string]> = Array.isArray(parsed.edges)
          ? parsed.edges
          : nodes.slice(0, -1).map((n, idx) => [n.id, nodes[idx + 1].id]);
        return {
          kind: "diagram",
          title: (parsed.title || "Diagram Alur").trim(),
          nodes,
          edges,
        };
      }
    } catch {
      // Fall through to arrow text syntax
    }
  }

  let title = "Diagram Alur";
  const nodes: LessonDiagramNode[] = [];
  const edges: Array<[string, string]> = [];
  const seenIds = new Map<string, string>();

  const ensureNode = (rawLabel: string): string => {
    const outer = rawLabel.replace(/^[\[(]+|[\])]+$/g, "").trim();
    const focalMatch = outer.match(/^(?:focal|\*)\s*:?\s*(.+)$/i);
    const isFocal = Boolean(focalMatch);
    const clean = (focalMatch ? focalMatch[1] : outer).trim();
    const existing = seenIds.get(clean.toLowerCase());
    if (existing) return existing;
    const id = `n${nodes.length + 1}`;
    seenIds.set(clean.toLowerCase(), id);
    nodes.push({
      id,
      label: clean,
      tone: isFocal ? "primary" : "neutral",
    });
    return id;
  };

  for (const line of trimmed.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const titleMatch = t.match(/^(?:title|judul)\s*:\s*(.+)$/i);
    if (titleMatch) {
      title = titleMatch[1].trim();
      continue;
    }
    if (t.includes("->") || t.includes("→")) {
      const steps = t
        .split(/\s*(?:->|→)\s*/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (let s = 0; s < steps.length; s += 1) {
        const id = ensureNode(steps[s]);
        if (s > 0) {
          const prevId = ensureNode(steps[s - 1]);
          edges.push([prevId, id]);
        }
      }
    }
  }

  if (nodes.length < 2) return null;
  return { kind: "diagram", title, nodes, edges };
}

function parseAnalogyBlock(
  raw: string
): Extract<LessonBlock, { kind: "analogy" }> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let title = "Analogi & Ilustrasi";
  let scene = "brain-tools";
  let concept = "";
  let metaphor = "";
  let takeaway = "";
  const extraLines: string[] = [];

  for (const line of trimmed.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const kv = t.match(/^([a-zA-Z_]+)\s*:\s*(.+)$/);
    if (kv) {
      const key = kv[1].toLowerCase();
      const val = kv[2].trim();
      if (key === "judul" || key === "title") {
        title = val;
        continue;
      }
      if (key === "scene" || key === "ilustrasi") {
        scene = val.toLowerCase();
        continue;
      }
      if (key === "konsep" || key === "concept" || key === "teknis") {
        concept = val;
        continue;
      }
      if (key === "perumpamaan" || key === "analogi" || key === "metaphor") {
        metaphor = val;
        continue;
      }
      if (key === "inti" || key === "takeaway" || key === "kesimpulan") {
        takeaway = val;
        continue;
      }
    }
    extraLines.push(t);
  }

  if (!concept && !metaphor && extraLines.length > 0) {
    metaphor = extraLines.join(" ");
  }
  if (!concept && !metaphor) return null;

  return {
    kind: "analogy",
    title,
    scene,
    concept,
    metaphor,
    ...(takeaway ? { takeaway } : {}),
  };
}

const VALID_INTERACTIVE_MODES = new Set<InteractiveDiagramMode>([
  "pipeline-explorer",
  "flow-simulator",
  "layer-inspector",
]);

function parseInteractiveBlock(
  raw: string
): Extract<LessonBlock, { kind: "interactive" }> | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(trimmed) as {
      preset?: unknown;
      mode?: unknown;
      title?: unknown;
      subtitle?: unknown;
      config?: unknown;
    };
    const title = typeof parsed.title === "string" ? parsed.title.trim() : "";
    if (!title) return null;
    const preset =
      typeof parsed.preset === "string" && parsed.preset.trim()
        ? parsed.preset.trim()
        : undefined;
    const mode =
      typeof parsed.mode === "string" &&
      VALID_INTERACTIVE_MODES.has(parsed.mode as InteractiveDiagramMode)
        ? (parsed.mode as InteractiveDiagramMode)
        : undefined;
    if (!preset && !mode) return null;
    const subtitle =
      typeof parsed.subtitle === "string" && parsed.subtitle.trim()
        ? parsed.subtitle.trim()
        : undefined;
    const config =
      parsed.config && typeof parsed.config === "object" && !Array.isArray(parsed.config)
        ? (parsed.config as Record<string, unknown>)
        : undefined;
    return {
      kind: "interactive",
      spec: {
        title,
        ...(preset ? { preset } : {}),
        ...(mode ? { mode } : {}),
        ...(subtitle ? { subtitle } : {}),
        ...(config ? { config } : {}),
      },
    };
  } catch {
    return null;
  }
}

export interface ParseMarkdownOptions {
  preserveLineBreaks?: boolean;
}

/** Parse lesson Markdown (frontmatter stripped) into structured blocks including GFM tables. */
export function parseMarkdownBlocks(
  markdown: string,
  options?: ParseMarkdownOptions
): LessonBlock[] {
  const preserveLineBreaks = Boolean(options?.preserveLineBreaks);
  const body = preserveLineBreaks
    ? markdown
    : markdown.replace(/^---[\s\S]*?---\s*/, "");
  const lines = body.split(/\r?\n/);
  const blocks: LessonBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim() || "ts";
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      const rawFence = codeLines.join("\n");
      const lowerLang = lang.toLowerCase();
      if (lowerLang === "diagram") {
        const diagram = parseDiagramBlock(rawFence);
        if (diagram) {
          blocks.push(diagram);
          continue;
        }
      }
      if (lowerLang === "interactive") {
        const interactive = parseInteractiveBlock(rawFence);
        if (interactive) {
          blocks.push(interactive);
          continue;
        }
      }
      if (lowerLang === "analogi" || lowerLang === "analogy" || lowerLang === "ilustrasi") {
        const analogy = parseAnalogyBlock(rawFence);
        if (analogy) {
          blocks.push(analogy);
          continue;
        }
      }
      blocks.push({ kind: "code", lang, code: rawFence });
      continue;
    }

    if (isDividerLine(trimmed)) {
      blocks.push({ kind: "divider" });
      i += 1;
      continue;
    }

    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      blocks.push({
        kind: "image",
        alt: imgMatch[1] || "Ilustrasi Materi",
        src: imgMatch[2],
      });
      i += 1;
      continue;
    }

    const vidTag = trimmed.match(/^@\[video\]\(([^)]+)\)$/i);
    if (vidTag) {
      blocks.push({ kind: "video", url: vidTag[1] });
      i += 1;
      continue;
    }

    const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      blocks.push({
        kind: "heading",
        level: hMatch[1].length as 1 | 2 | 3 | 4,
        text: hMatch[2].trim(),
      });
      i += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        qLines.push(lines[i].trim().replace(/^>\s*/, ""));
        i += 1;
      }
      blocks.push({
        kind: "callout",
        text: qLines.join(preserveLineBreaks ? "\n" : " "),
      });
      continue;
    }

    if (isTableStart(lines, i)) {
      const rawHeaders = splitTableCells(lines[i]);
      const rawAlignments = parseTableAlignments(lines[i + 1])!;
      const colCount = Math.max(rawHeaders.length, rawAlignments.length);
      const headers = Array.from({ length: colCount }, (_, idx) => rawHeaders[idx] ?? "");
      const alignments: TableAlignment[] = Array.from(
        { length: colCount },
        (_, idx) => rawAlignments[idx] ?? "left"
      );
      i += 2;

      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i];
        const rowTrimmed = rowLine.trim();
        if (
          !rowTrimmed ||
          !rowLine.includes("|") ||
          rowTrimmed.startsWith("```") ||
          rowTrimmed.startsWith(">") ||
          isDividerLine(rowTrimmed) ||
          /^(#{1,4})\s+/.test(rowLine) ||
          isListLine(rowTrimmed)
        ) {
          break;
        }
        const cells = splitTableCells(rowLine);
        rows.push(Array.from({ length: colCount }, (_, idx) => cells[idx] ?? ""));
        i += 1;
      }

      blocks.push({ kind: "table", headers, alignments, rows });
      continue;
    }

    if (isListLine(trimmed)) {
      const ordered = /^\d+\.\s+/.test(trimmed);
      const baseIndent = line.search(/\S/);
      const items: LessonListItem[] = [];

      while (i < lines.length) {
        const curLine = lines[i];
        const curTrimmed = curLine.trim();
        if (!curTrimmed) break;

        const curIndent = curLine.search(/\S/);
        const isNested = curIndent >= baseIndent + 2 && /^(\-|\*|\d+\.)\s+/.test(curTrimmed);
        if (isNested && items.length > 0) {
          const prev = items[items.length - 1];
          prev.children = prev.children || [];
          prev.children.push(curTrimmed.replace(/^(\-|\*|\d+\.)\s+/, ""));
          i += 1;
          continue;
        }

        const matchesSameList = ordered
          ? /^\d+\.\s+/.test(curTrimmed)
          : /^(\-|\*)\s+/.test(curTrimmed);
        if (!matchesSameList) break;

        items.push({ text: curTrimmed.replace(/^(\-|\*|\d+\.)\s+/, "") });
        i += 1;
      }

      blocks.push({ kind: "list", ordered, items });
      continue;
    }

    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith("```") &&
      !isDividerLine(lines[i].trim()) &&
      !lines[i].match(/^(#{1,4})\s+/) &&
      !lines[i].trim().startsWith(">") &&
      !isTableStart(lines, i) &&
      !isListLine(lines[i].trim()) &&
      !/^!\[/.test(lines[i].trim()) &&
      !/^@\[video\]/i.test(lines[i].trim())
    ) {
      pLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({
      kind: "paragraph",
      text: pLines.join(preserveLineBreaks ? "\n" : " "),
    });
  }

  return blocks;
}
