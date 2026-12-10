"use client";

import React, { useState } from "react";

interface MarkdownLessonProps {
  markdown: string;
}

type Block =
  | { kind: "heading"; level: 1 | 2 | 3; text: string }
  | { kind: "code"; lang: string; code: string }
  | { kind: "callout"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "paragraph"; text: string };

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((p, idx) => {
    if (p.startsWith("`") && p.endsWith("`")) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[var(--inset)] border border-[var(--border-subtle)] font-mono text-[12px] text-[var(--amber)]"
        >
          {p.slice(1, -1)}
        </code>
      );
    }
    if (p.startsWith("**") && p.endsWith("**")) {
      return (
        <strong key={idx} className="font-bold text-[var(--text-primary)]">
          {p.slice(2, -2)}
        </strong>
      );
    }
    if (p.startsWith("*") && p.endsWith("*")) {
      return (
        <em key={idx} className="italic">
          {p.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{p}</React.Fragment>;
  });
}

function parseBlocks(markdown: string): Block[] {
  const body = markdown.replace(/^---[\s\S]*?---\s*/, "");
  const lines = body.split(/\r?\n/);
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim() || "ts";
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push({ kind: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      blocks.push({
        kind: "heading",
        level: hMatch[1].length as 1 | 2 | 3,
        text: hMatch[2].trim(),
      });
      i += 1;
      continue;
    }

    if (line.trim().startsWith(">")) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        qLines.push(lines[i].trim().replace(/^>\s*/, ""));
        i += 1;
      }
      blocks.push({ kind: "callout", text: qLines.join(" ") });
      continue;
    }

    if (/^(\-|\*|\d+\.)\s+/.test(line.trim())) {
      const items: string[] = [];
      while (i < lines.length && /^(\-|\*|\d+\.)\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^(\-|\*|\d+\.)\s+/, ""));
        i += 1;
      }
      blocks.push({ kind: "list", items });
      continue;
    }

    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith("#") &&
      !lines[i].trim().startsWith("```") &&
      !lines[i].trim().startsWith(">") &&
      !/^(\-|\*|\d+\.)\s+/.test(lines[i].trim())
    ) {
      pLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ kind: "paragraph", text: pLines.join(" ") });
  }
  return blocks;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const lines = code.split("\n");
  return (
    <div className="rounded-2xl bg-[var(--code-bg)] border border-[var(--border-default)] overflow-hidden">
      <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between text-[11px] font-mono text-[#9A94A6]">
        <span>{lang}</span>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="px-2 py-0.5 rounded bg-white/10 text-white hover:bg-white/15 cursor-pointer"
        >
          {copied ? "Tersalin" : "Copy"}
        </button>
      </div>
      <div className="p-3.5 overflow-x-auto font-mono text-xs leading-relaxed text-[#EBD282]">
        {lines.map((ln, idx) => (
          <div key={idx} className="flex gap-4">
            <span className="select-none text-[#6E656E] w-5 text-right shrink-0">
              {idx + 1}
            </span>
            <span className="whitespace-pre text-[#F5F1E8]">{ln}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MarkdownLesson({ markdown }: MarkdownLessonProps) {
  const blocks = parseBlocks(markdown);
  return (
    <div className="space-y-4 text-sm leading-relaxed">
      {blocks.map((b, idx) => {
        if (b.kind === "heading") {
          const cls =
            b.level === 1
              ? "text-2xl font-bold tracking-tight"
              : b.level === 2
                ? "text-lg font-bold pt-2"
                : "text-base font-semibold pt-1";
          return (
            <div key={idx} className={cls}>
              {renderInline(b.text)}
            </div>
          );
        }
        if (b.kind === "code") {
          return <CodeBlock key={idx} lang={b.lang} code={b.code} />;
        }
        if (b.kind === "callout") {
          return (
            <blockquote
              key={idx}
              className="pl-4 py-1.5 border-l-3 border-[var(--amber)] bg-[var(--amber-tint)]/40 rounded-r-xl text-xs text-[var(--text-primary)] leading-relaxed"
            >
              {renderInline(b.text)}
            </blockquote>
          );
        }
        if (b.kind === "list") {
          return (
            <ul key={idx} className="space-y-1.5 pl-4 list-disc text-[var(--text-secondary)]">
              {b.items.map((item, k) => (
                <li key={k}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx} className="text-[var(--text-secondary)]">
            {renderInline(b.text)}
          </p>
        );
      })}
    </div>
  );
}
