"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowDown,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Lightbulb,
  Minus,
  Plus,
  X,
  ZoomIn,
} from "lucide-react";
import { extractVideoEmbed } from "@/lib/media-embed";
import {
  parseMarkdownBlocks,
  type LessonDiagramNode,
  type TableAlignment,
} from "@/lib/learn-markdown";

const ChessLessonStepper = dynamic(
  () => import("./ChessLessonStepper").then((m) => m.ChessLessonStepper),
  {
    ssr: false,
    loading: () => (
      <div className="my-3 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-4 text-xs text-[var(--text-muted)]">
        Memuat papan catur interaktif...
      </div>
    ),
  }
);

export type LessonFontSize = "sm" | "base" | "lg";

interface MarkdownLessonProps {
  markdown: string;
  fontSize?: LessonFontSize;
  skipLeadingH1?: boolean;
}

const TABLE_ALIGN_CLASS: Record<TableAlignment, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(
    /(`[^`\n]+`|\*\*\*(?:[^*\n]|\*(?!\*\*))+?\*\*\*|\*\*(?:[^*\n]|\*(?!\*))+?\*\*|~~[^~\n]+~~|\*[^\s*\n](?:[^*\n]*[^\s*\n])?\*|\[[^\]]+\]\([^)]+\))/g
  );
  return parts.map((p, idx) => {
    if (!p) return null;
    if (p.startsWith("`") && p.endsWith("`") && p.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md bg-[var(--inset)] border border-[var(--border-subtle)] font-mono text-[0.88em] text-[var(--amber)]"
        >
          {p.slice(1, -1)}
        </code>
      );
    }
    if (p.startsWith("***") && p.endsWith("***") && p.length > 6) {
      return (
        <strong key={idx} className="font-bold text-[var(--text-primary)]">
          <em className="italic">{renderInline(p.slice(3, -3))}</em>
        </strong>
      );
    }
    if (p.startsWith("**") && p.endsWith("**") && p.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[var(--text-primary)]">
          {renderInline(p.slice(2, -2))}
        </strong>
      );
    }
    if (p.startsWith("~~") && p.endsWith("~~") && p.length > 4) {
      return (
        <del key={idx} className="line-through opacity-75">
          {renderInline(p.slice(2, -2))}
        </del>
      );
    }
    if (p.startsWith("*") && p.endsWith("*") && p.length > 2) {
      return (
        <em key={idx} className="italic">
          {renderInline(p.slice(1, -1))}
        </em>
      );
    }
    const linkMatch = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-[var(--amber)] underline underline-offset-2 hover:opacity-80"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <React.Fragment key={idx}>{p}</React.Fragment>;
  });
}

export function renderInlineMarkdown(text: string): React.ReactNode[] {
  return renderInline(text);
}

export function ChatMarkdownText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const blocks = parseMarkdownBlocks(text, { preserveLineBreaks: true });
  if (blocks.length === 0) {
    return <span className={className}>{text}</span>;
  }
  return (
    <div className={`space-y-1.5 text-pretty break-words ${className}`}>
      {blocks.map((b, idx) => {
        if (b.kind === "heading") {
          return (
            <div key={idx} className="font-bold text-[var(--text-primary)] pt-0.5">
              {renderInline(b.text)}
            </div>
          );
        }
        if (b.kind === "list") {
          const ListTag = b.ordered ? "ol" : "ul";
          return (
            <ListTag
              key={idx}
              className={`space-y-1 pl-4 ${
                b.ordered ? "list-decimal" : "list-disc"
              }`}
            >
              {b.items.map((item, k) => (
                <li key={k} className="leading-relaxed">
                  <span>{renderInline(item.text)}</span>
                  {item.children?.length ? (
                    <ul className="mt-1 space-y-0.5 pl-4 list-[circle]">
                      {item.children.map((sub, sIdx) => (
                        <li key={sIdx}>{renderInline(sub)}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ListTag>
          );
        }
        if (b.kind === "table") {
          return (
            <div
              key={idx}
              className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]"
            >
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--inset)]">
                    {b.headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        className={`px-2.5 py-1.5 font-bold text-[var(--text-primary)] ${
                          TABLE_ALIGN_CLASS[b.alignments[hIdx] || "left"]
                        }`}
                      >
                        {renderInline(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {b.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-2.5 py-1.5 text-[var(--text-secondary)] ${
                            TABLE_ALIGN_CLASS[b.alignments[cIdx] || "left"]
                          }`}
                        >
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (b.kind === "code") {
          return (
            <pre
              key={idx}
              className="rounded-xl bg-[var(--code-bg)] border border-white/10 px-3 py-2 overflow-x-auto font-mono text-[11px] leading-relaxed text-[#EBD282]"
            >
              <code>{b.code}</code>
            </pre>
          );
        }
        if (b.kind === "callout") {
          return (
            <blockquote
              key={idx}
              className="pl-2.5 py-1 border-l-2 border-[var(--amber)] bg-[var(--amber-tint)]/35 rounded-r-lg text-[var(--text-primary)] whitespace-pre-line"
            >
              {renderInline(b.text)}
            </blockquote>
          );
        }
        if (b.kind === "divider") {
          return <hr key={idx} className="border-[var(--border-subtle)] my-2" />;
        }
        if (b.kind === "paragraph") {
          return (
            <p key={idx} className="leading-relaxed whitespace-pre-line">
              {renderInline(b.text)}
            </p>
          );
        }
        return null;
      })}
    </div>
  );
}

function ImageLightbox({
  src,
  svgScene,
  alt,
  onClose,
}: {
  src?: string;
  svgScene?: string;
  alt: string;
  onClose: () => void;
}) {
  const [zoom, setZoom] = useState<number>(1);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)));
      if (e.key === "-") setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)));
      if (e.key === "0") setZoom(1);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt || "Pratinjau gambar diperbesar"}
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-sm flex flex-col p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-wrap items-center justify-between gap-2 pb-3 text-xs text-[#F5F1E8]"
      >
        <p className="font-medium text-xs sm:text-sm text-[#F5F1E8] line-clamp-2 max-w-2xl">
          {alt || "Pratinjau Gambar"}
        </p>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
            aria-label="Perkecil gambar"
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            title="Reset zoom ke 100%"
            className="px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 font-mono text-[11px] tabular-nums text-white cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
            aria-label="Perbesar gambar"
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
          >
            <Plus className="w-4 h-4" />
          </button>
          {src ? (
            <a
              href={src}
              target="_blank"
              rel="noreferrer"
              title="Buka gambar asli di tab baru"
              aria-label="Buka gambar asli di tab baru"
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="p-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] hover:opacity-90 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex-1 overflow-auto rounded-2xl border border-white/10 bg-[#15131A]/95 p-3 sm:p-5 flex items-center justify-center"
      >
        {svgScene ? (
          <div
            style={{
              width: zoom === 1 ? "min(100%, 880px)" : `${Math.round(zoom * 880)}px`,
            }}
            className="aspect-[220/128] rounded-xl bg-[var(--surface)] border border-[var(--amber-border)] p-4 sm:p-6 flex items-center justify-center shrink-0 transition-all duration-150 motion-reduce:transition-none"
          >
            <AnalogyIllustrationSvg scene={svgScene} />
          </div>
        ) : src ? (
          <img
            src={src}
            alt={alt}
            style={{
              width: zoom === 1 ? "auto" : `${Math.round(zoom * 100)}%`,
              maxWidth: zoom === 1 ? "100%" : "none",
              maxHeight: zoom === 1 ? "80vh" : "none",
            }}
            className="rounded-xl object-contain select-none transition-all duration-150 motion-reduce:transition-none"
          />
        ) : null}
      </div>
    </div>
  );
}

const CODE_FONT: Record<LessonFontSize, string> = {
  sm: "text-[11px]",
  base: "text-xs",
  lg: "text-sm",
};

function getDiagramNodeTone(tone?: string): string {
  switch (tone) {
    case "primary":
      return "bg-[var(--rail-bg)] border-2 border-[var(--amber)] text-[#F5F1E8]";
    case "sage":
      return "bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)]";
    case "coral":
      return "bg-[var(--coral-tint)] border border-[var(--coral-border)] text-[var(--coral)]";
    case "amber":
    case "warning":
      return "bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)]";
    default:
      return "bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-primary)]";
  }
}

function AnalogyIllustrationSvg({ scene }: { scene: string }) {
  // Dedicated Chess Opening domain SVG illustrations
  if (scene.includes("chess-pillars")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="10" y="14" width="94" height="44" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="57" y="33" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">1. Pusat (e4/d4)</text>
        <text x="57" y="47" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Kuasai Ruang</text>

        <rect x="116" y="14" width="94" height="44" rx="8" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.6" />
        <text x="163" y="33" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--sage)">2. Develop Cepat</text>
        <text x="163" y="47" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Kuda &amp; Gajah Aktif</text>

        <rect x="10" y="70" width="94" height="44" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.6" />
        <text x="57" y="89" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--text-primary)">3. Jaga Tempo</text>
        <text x="57" y="103" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Hindari Gerak Ganda</text>

        <rect x="116" y="70" width="94" height="44" rx="8" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.6" />
        <text x="163" y="89" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--coral)">4. Rokade Awal</text>
        <text x="163" y="103" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Raja Aman + Benteng</text>
      </svg>
    );
  }

  if (scene.includes("chess-danish-battery")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="14" y="14" width="84" height="88" rx="9" fill="var(--inset)" stroke="var(--border-default)" strokeWidth="1.6" />
        <rect x="24" y="72" width="20" height="20" rx="4" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="34" y="85" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">Bb2</text>
        <rect x="52" y="54" width="20" height="20" rx="4" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="62" y="67" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">Bc4</text>
        <circle cx="80" cy="30" r="10" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.8" />
        <text x="80" y="33" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--coral)">f7/g7</text>
        <line x1="42" y1="74" x2="74" y2="38" stroke="var(--amber)" strokeWidth="2" strokeDasharray="3 2" />
        <line x1="67" y1="54" x2="77" y2="40" stroke="var(--amber)" strokeWidth="2" />

        <rect x="110" y="18" width="96" height="80" rx="9" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.7" />
        <text x="158" y="42" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--sage)">-2 Pion = +3 Tempo</text>
        <text x="158" y="60" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">2 Diagonal Terbuka</text>
        <text x="158" y="76" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">Target Raja f7 &amp; g7</text>
        <text x="110" y="117" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Danish Gambit menukar materi demi kecepatan serangan</text>
      </svg>
    );
  }

  if (scene.includes("chess-danish-risk")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="10" y="16" width="62" height="82" rx="8" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.7" />
        <text x="41" y="36" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--coral)">Full Danish</text>
        <text x="41" y="54" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">4. Bc4 cxb2</text>
        <text x="41" y="70" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Minus 2 Pion</text>
        <text x="41" y="84" textAnchor="middle" fontSize="8" fill="var(--coral)">High Risk</text>

        <rect x="79" y="16" width="62" height="82" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.7" />
        <text x="110" y="36" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">Half Danish</text>
        <text x="110" y="54" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">4. Nxc3</text>
        <text x="110" y="70" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Minus 1 Pion</text>
        <text x="110" y="84" textAnchor="middle" fontSize="8" fill="var(--amber)">Balanced</text>

        <rect x="148" y="16" width="62" height="82" rx="8" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.7" />
        <text x="179" y="36" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--sage)">Scotch</text>
        <text x="179" y="54" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">2. Nf3 3. d4</text>
        <text x="179" y="70" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Solid + Tajam</text>
        <text x="179" y="84" textAnchor="middle" fontSize="8" fill="var(--sage)">1200+ Ready</text>

        <text x="110" y="115" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Tangga kendali risiko Putih dari All-In ke Solid</text>
      </svg>
    );
  }

  if (scene.includes("chess-caro-bishop")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="10" y="14" width="94" height="86" rx="9" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.7" />
        <text x="57" y="33" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--coral)">French (1...e6)</text>
        <rect x="30" y="46" width="54" height="20" rx="5" fill="var(--surface)" stroke="var(--coral)" strokeWidth="1.4" />
        <text x="57" y="59" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Pion e6 Blokir</text>
        <text x="57" y="84" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--coral)">Gajah c8 Terkurung</text>

        <rect x="116" y="14" width="94" height="86" rx="9" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.9" />
        <text x="163" y="33" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--sage)">Caro-Kann (1...c6)</text>
        <rect x="134" y="46" width="58" height="20" rx="5" fill="var(--surface)" stroke="var(--sage)" strokeWidth="1.4" />
        <text x="163" y="59" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Keluar Bf5 Dulu!</text>
        <text x="163" y="84" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--sage)">Baru Tutup e6</text>

        <text x="110" y="116" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Urutan emas Caro-Kann: c6 -&gt; d5 -&gt; Bf5 -&gt; baru e6</text>
      </svg>
    );
  }

  if (scene.includes("chess-caro-chain")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="18" y="18" width="84" height="80" rx="9" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.6" />
        <text x="60" y="36" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--text-primary)">Rantai Putih</text>
        <rect x="30" y="45" width="28" height="20" rx="4" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.5" />
        <text x="44" y="58" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--coral)">d4</text>
        <rect x="64" y="35" width="28" height="20" rx="4" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.5" />
        <text x="78" y="48" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--amber)">e5</text>
        <text x="60" y="84" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Pangkal rantai di d4</text>

        <path d="M104 56 L126 56" stroke="var(--sage)" strokeWidth="2.2" />
        <path d="M121 51 L127 56 L121 61" fill="none" stroke="var(--sage)" strokeWidth="2.2" strokeLinecap="round" />

        <rect x="130" y="18" width="76" height="80" rx="9" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="168" y="38" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--sage)">Hantam Pangkal</text>
        <text x="168" y="57" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text-primary)">1. ...c5!</text>
        <text x="168" y="72" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">2. Nc6 + Qb6</text>
        <text x="168" y="87" textAnchor="middle" fontSize="8" fill="var(--sage)">Runtuhkan d4</text>

        <text x="110" y="115" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Di Advance (3. e5), target utama Hitam selalu pion d4</text>
      </svg>
    );
  }

  if (scene.includes("chess-slav-bridge")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="12" y="18" width="84" height="78" rx="9" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.7" />
        <text x="54" y="38" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">Lawan 1. e4</text>
        <text x="54" y="56" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text-primary)">1...c6 + 2...d5</text>
        <text x="54" y="74" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Caro-Kann</text>

        <path d="M98 57 L122 57" stroke="var(--sage)" strokeWidth="2.2" strokeDasharray="3 2" />
        <path d="M117 52 L123 57 L117 62" fill="none" stroke="var(--sage)" strokeWidth="2.2" strokeLinecap="round" />

        <rect x="124" y="18" width="84" height="78" rx="9" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="166" y="38" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--sage)">Lawan 1. d4</text>
        <text x="166" y="56" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text-primary)">1...d5 + 2...c6</text>
        <text x="166" y="74" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Slav Defense</text>

        <text x="110" y="114" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Satu struktur pion kembar untuk menghadapi 1. e4 maupun 1. d4</text>
      </svg>
    );
  }

  // Dedicated AI Mastery domain SVG illustrations (viewBox 220x128 with large, crisp typography)
  if (scene.includes("ai-stairs")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="8" y="84" width="48" height="30" rx="6" fill="var(--elevated)" stroke="var(--border-default)" strokeWidth="1.6" />
        <text x="32" y="103" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-primary)">1. Dasar</text>
        <rect x="60" y="62" width="48" height="52" rx="6" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="84" y="85" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--amber)">2. Tools</text>
        <text x="84" y="100" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">MCP/Proj</text>
        <rect x="112" y="38" width="48" height="76" rx="6" fill="var(--surface)" stroke="var(--amber-border)" strokeWidth="1.7" />
        <text x="136" y="65" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-primary)">3. Build</text>
        <text x="136" y="80" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Apps/SOP</text>
        <rect x="164" y="12" width="48" height="102" rx="6" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.9" />
        <text x="188" y="42" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--sage)">4. Orch</text>
        <text x="188" y="57" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">4 Organ</text>
        <path d="M18 72 L156 16" fill="none" stroke="var(--amber)" strokeWidth="1.9" strokeDasharray="4 3" />
        <path d="M150 14 L157 16 L154 22" fill="none" stroke="var(--amber)" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    );
  }

  if (scene.includes("ai-brain-harness")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="8" y="18" width="58" height="68" rx="10" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.8" />
        <text x="37" y="44" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="var(--amber)">LLM</text>
        <text x="37" y="60" textAnchor="middle" fontSize="9" fill="var(--text-secondary)">Otak</text>
        <text x="37" y="74" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Penalaran</text>
        <text x="75" y="56" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--amber)">+</text>
        <rect x="84" y="18" width="62" height="68" rx="10" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.8" />
        <text x="115" y="43" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--text-primary)">Harness</text>
        <text x="115" y="59" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">Tools + SOP</text>
        <text x="115" y="74" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Memory</text>
        <text x="155" y="56" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--sage)">=</text>
        <rect x="164" y="18" width="48" height="68" rx="10" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="2" />
        <text x="188" y="48" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--sage)">AI</text>
        <text x="188" y="64" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--sage)">Agent</text>
        <text x="110" y="110" textAnchor="middle" fontSize="9" fill="var(--text-muted)">Otak pintar butuh badan &amp; perkakas kerja</text>
      </svg>
    );
  }

  if (scene.includes("ai-layers")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="14" y="8" width="192" height="24" rx="6" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="110" y="24" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--sage)">L3: AI Solutions (SaaS / SOP Bisnis)</text>
        <rect x="14" y="37" width="192" height="24" rx="6" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.7" />
        <text x="110" y="53" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--amber)">L2: Harness (Antigravity / Web / CLI)</text>
        <rect x="14" y="66" width="192" height="24" rx="6" fill="var(--surface)" stroke="var(--amber-border)" strokeWidth="1.6" />
        <text x="110" y="82" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text-primary)">L1: Foundation Model (GPT/Claude/Gemini)</text>
        <rect x="14" y="95" width="192" height="24" rx="6" fill="var(--elevated)" stroke="var(--border-default)" strokeWidth="1.6" />
        <text x="110" y="111" textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--text-secondary)">L0: Infra (GPU, Data Center, Listrik)</text>
      </svg>
    );
  }

  if (scene.includes("ai-cloud-local")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="10" y="12" width="94" height="90" rx="10" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.8" />
        <text x="57" y="31" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--amber)">Closed (Cloud)</text>
        <path d="M36 56 C31 50, 41 42, 51 45 C58 40, 72 44, 71 54 C78 57, 75 66, 66 66 H41 C33 66, 30 60, 36 56 Z" fill="var(--surface)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="57" y="83" textAnchor="middle" fontSize="9" fill="var(--text-primary)">Otak Raksasa</text>
        <text x="57" y="96" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Butuh Internet</text>

        <rect x="116" y="12" width="94" height="90" rx="10" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="163" y="31" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--sage)">Open (Lokal)</text>
        <rect x="142" y="42" width="42" height="24" rx="3.5" fill="var(--surface)" stroke="var(--sage)" strokeWidth="1.6" />
        <line x1="136" y1="69" x2="190" y2="69" stroke="var(--sage)" strokeWidth="2.2" strokeLinecap="round" />
        <text x="163" y="83" textAnchor="middle" fontSize="9" fill="var(--text-primary)">100% Privat</text>
        <text x="163" y="96" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Offline · Butuh GPU</text>
        <text x="110" y="119" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Pilih sesuai sensitivitas data &amp; berat tugas</text>
      </svg>
    );
  }

  if (scene.includes("ai-trinity")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="8" y="12" width="64" height="64" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.7" />
        <text x="40" y="34" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--text-primary)">ChatGPT</text>
        <text x="40" y="51" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">Serba Bisa</text>
        <text x="40" y="65" textAnchor="middle" fontSize="8" fill="var(--text-muted)">+ Codex</text>

        <rect x="78" y="12" width="64" height="64" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.8" />
        <text x="110" y="34" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--amber)">Claude</text>
        <text x="110" y="51" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Tulis &amp; Code</text>
        <text x="110" y="65" textAnchor="middle" fontSize="8" fill="var(--amber)">H · S · O · F</text>

        <rect x="148" y="12" width="64" height="64" rx="8" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="180" y="34" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--sage)">Gemini</text>
        <text x="180" y="51" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Google &amp; AGY</text>
        <text x="180" y="65" textAnchor="middle" fontSize="8" fill="var(--sage)">Multimodal</text>

        <rect x="14" y="86" width="192" height="30" rx="7" fill="var(--elevated)" stroke="var(--amber-border)" strokeWidth="1.5" />
        <text x="110" y="105" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--amber)">Pilih Model Terpintar untuk Tugas Kritis</text>
      </svg>
    );
  }

  if (scene.includes("ai-context")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="10" y="14" width="86" height="84" rx="9" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.7" />
        <text x="53" y="34" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--coral)">Tanpa Konteks</text>
        <line x1="22" y1="48" x2="84" y2="48" stroke="var(--coral)" strokeWidth="2" strokeLinecap="round" />
        <text x="53" y="67" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">&quot;Buatkan lagu&quot;</text>
        <text x="53" y="85" textAnchor="middle" fontSize="8" fill="var(--coral)">AI Menebak Acak</text>

        <path d="M100 56 H118" stroke="var(--amber)" strokeWidth="2.2" />
        <path d="M113 51 L119 56 L113 61" fill="none" stroke="var(--amber)" strokeWidth="2.2" strokeLinecap="round" />

        <rect x="124" y="14" width="86" height="84" rx="9" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="167" y="34" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--sage)">Konteks .md</text>
        <rect x="136" y="42" width="62" height="30" rx="5" fill="var(--surface)" stroke="var(--sage)" strokeWidth="1.4" />
        <text x="167" y="55" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--text-primary)">2-3 Contoh</text>
        <text x="167" y="67" textAnchor="middle" fontSize="8" fill="var(--sage)">+ Audiens</text>
        <text x="167" y="87" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--sage)">Output Presisi!</text>
        <text x="110" y="117" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Format .md / .json jauh lebih jernih dari PDF</text>
      </svg>
    );
  }

  if (scene.includes("ai-prompt-recipe")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="8" y="8" width="204" height="24" rx="6" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="110" y="24" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--amber)">Rumus 5 Bahan Prompt</text>
        <rect x="8" y="40" width="38" height="40" rx="6" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="27" y="57" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--text-primary)">1.Peran</text>
        <text x="27" y="70" textAnchor="middle" fontSize="7" fill="var(--text-muted)">Opsional</text>
        <rect x="49" y="40" width="42" height="40" rx="6" fill="var(--surface)" stroke="var(--amber-border)" strokeWidth="1.5" />
        <text x="70" y="57" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--amber)">2.Konteks</text>
        <text x="70" y="70" textAnchor="middle" fontSize="7" fill="var(--text-muted)">Situasi</text>
        <rect x="94" y="40" width="38" height="40" rx="6" fill="var(--surface)" stroke="var(--sage)" strokeWidth="1.5" />
        <text x="113" y="57" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--sage)">3.Tugas</text>
        <text x="113" y="70" textAnchor="middle" fontSize="7" fill="var(--text-muted)">Spesifik</text>
        <rect x="135" y="40" width="38" height="40" rx="6" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="154" y="57" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--text-primary)">4.Format</text>
        <text x="154" y="70" textAnchor="middle" fontSize="7" fill="var(--text-muted)">Tabel</text>
        <rect x="176" y="40" width="36" height="40" rx="6" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="194" y="57" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--text-primary)">5.Batas</text>
        <text x="194" y="70" textAnchor="middle" fontSize="7" fill="var(--text-muted)">Contoh</text>
        <rect x="16" y="90" width="188" height="28" rx="7" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.6" />
        <text x="110" y="108" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--sage)">Iterasi 1 Sesi · Suruh AI Bertanya Dulu</text>
      </svg>
    );
  }

  if (scene.includes("ai-quota-shield")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="8" y="14" width="64" height="84" rx="9" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.7" />
        <text x="40" y="34" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--coral)">Cek Fakta</text>
        <text x="40" y="53" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Minta Link</text>
        <text x="40" y="68" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">&amp; Tanggal</text>
        <text x="40" y="85" textAnchor="middle" fontSize="8" fill="var(--coral)">Anti Halu</text>

        <rect x="78" y="14" width="64" height="84" rx="9" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.7" />
        <text x="110" y="34" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">Privasi</text>
        <text x="110" y="53" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">No KTP/PIN</text>
        <text x="110" y="68" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">Incognito</text>
        <text x="110" y="85" textAnchor="middle" fontSize="8" fill="var(--amber)">No Training</text>

        <rect x="148" y="14" width="64" height="84" rx="9" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.7" />
        <text x="180" y="34" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--sage)">Kuota</text>
        <text x="180" y="53" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Chat Baru</text>
        <text x="180" y="68" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">Saring File</text>
        <text x="180" y="85" textAnchor="middle" fontSize="8" fill="var(--sage)">Hemat 5x</text>

        <text x="110" y="117" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">3 Sabuk Pengaman Wajib Pengguna AI</text>
      </svg>
    );
  }

  if (scene.includes("ai-mcp-bridge")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="6" y="18" width="62" height="72" rx="9" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.8" />
        <text x="37" y="42" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">Antigravity</text>
        <text x="37" y="58" textAnchor="middle" fontSize="8" fill="var(--text-primary)">Cursor / CLI</text>
        <text x="37" y="75" textAnchor="middle" fontSize="7.5" fill="var(--text-muted)">mcp_config</text>

        <rect x="76" y="22" width="68" height="64" rx="9" fill="var(--surface)" stroke="var(--sage)" strokeWidth="1.9" />
        <text x="110" y="42" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--sage)">MCP</text>
        <text x="110" y="58" textAnchor="middle" fontSize="8" fill="var(--text-primary)">HTTP OAuth 2.1</text>
        <text x="110" y="73" textAnchor="middle" fontSize="8" fill="var(--text-muted)">atau Stdio uvx</text>

        <path d="M68 48 H76 M144 48 H152" stroke="var(--amber)" strokeWidth="2.2" />
        <path d="M68 62 H76 M144 62 H152" stroke="var(--sage)" strokeWidth="2.2" strokeDasharray="3 2" />

        <rect x="152" y="18" width="62" height="72" rx="9" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="183" y="42" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--sage)">Apps</text>
        <text x="183" y="58" textAnchor="middle" fontSize="8" fill="var(--text-primary)">TradingView</text>
        <text x="183" y="75" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Gmail · DB</text>

        <text x="110" y="114" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--coral)">Aksi Tulis Wajib &quot;Needs Approval&quot;</text>
      </svg>
    );
  }

  if (scene.includes("ai-memory-vault")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="8" y="12" width="64" height="82" rx="9" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.7" />
        <text x="40" y="34" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--text-primary)">Skills</text>
        <text x="40" y="52" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">SOP Baku</text>
        <text x="40" y="67" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Reusable</text>
        <text x="40" y="83" textAnchor="middle" fontSize="8" fill="var(--amber)">SKILL.md</text>

        <rect x="78" y="12" width="64" height="82" rx="9" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.8" />
        <text x="110" y="34" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--amber)">Projects</text>
        <text x="110" y="52" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Terisolasi</text>
        <text x="110" y="67" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">1 Folder =</text>
        <text x="110" y="83" textAnchor="middle" fontSize="8" fill="var(--amber)">1 Urusan</text>

        <rect x="148" y="12" width="64" height="82" rx="9" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="180" y="34" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--sage)">Memory</text>
        <text x="180" y="52" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Audit Hasil</text>
        <text x="180" y="67" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Post-Mortem</text>
        <text x="180" y="83" textAnchor="middle" fontSize="8" fill="var(--sage)">Anti Bloat</text>

        <text x="110" y="115" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Pisahkan SOP, Konteks Proyek &amp; Evaluasi Hasil</text>
      </svg>
    );
  }

  if (scene.includes("ai-four-organs")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="10" y="10" width="94" height="46" rx="8" fill="var(--surface)" stroke="var(--amber)" strokeWidth="1.7" />
        <text x="57" y="29" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--amber)">1. EYES</text>
        <text x="57" y="45" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">Data &amp; MCP Aktual</text>

        <rect x="116" y="10" width="94" height="46" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.8" />
        <text x="163" y="29" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--amber)">2. BRAINS</text>
        <text x="163" y="45" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Debat Bull vs Bear</text>

        <rect x="10" y="64" width="94" height="46" rx="8" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.7" />
        <text x="57" y="83" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--coral)">3. HANDS</text>
        <text x="57" y="99" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Aksi + 3-Gate Aman</text>

        <rect x="116" y="64" width="94" height="46" rx="8" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.9" />
        <text x="163" y="83" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--sage)">4. MEMORY</text>
        <text x="163" y="99" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Audit &amp; Post-Mortem</text>

        <text x="110" y="123" textAnchor="middle" fontSize="8" fill="var(--text-muted)">1 Tool/Organ · Memory = Lapisan #1 Penentu Hidup</text>
      </svg>
    );
  }

  if (scene.includes("ai-three-gate")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="8" y="10" width="204" height="24" rx="6" fill="var(--elevated)" stroke="var(--border-default)" strokeWidth="1.5" />
        <text x="110" y="26" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--amber)">Python Deterministik + JSON State Bus</text>

        <rect x="8" y="42" width="62" height="56" rx="8" fill="var(--surface)" stroke="var(--amber)" strokeWidth="1.7" />
        <text x="39" y="61" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">Gate 1</text>
        <text x="39" y="76" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Rule PASS</text>
        <text x="39" y="89" textAnchor="middle" fontSize="8" fill="var(--amber)">+ SHA-256</text>

        <path d="M71 70 H78" stroke="var(--text-muted)" strokeWidth="1.8" />

        <rect x="79" y="42" width="62" height="56" rx="8" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.7" />
        <text x="110" y="61" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--coral)">Gate 2</text>
        <text x="110" y="76" textAnchor="middle" fontSize="8" fill="var(--text-primary)">Ketik &quot;yes&quot;</text>
        <text x="110" y="89" textAnchor="middle" fontSize="8" fill="var(--coral)">1 Aksi Saja</text>

        <path d="M142 70 H149" stroke="var(--text-muted)" strokeWidth="1.8" />

        <rect x="150" y="42" width="62" height="56" rx="8" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="181" y="61" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--sage)">Gate 3</text>
        <text x="181" y="76" textAnchor="middle" fontSize="8" fill="var(--text-primary)">Allow Once</text>
        <text x="181" y="89" textAnchor="middle" fontSize="8" fill="var(--sage)">MCP Card</text>

        <text x="110" y="117" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Ubah 1 digit payload = Fingerprint otomatis batal!</text>
      </svg>
    );
  }

  // Dedicated Forward Deployed Engineer (FDE) domain SVG illustrations
  if (scene.includes("fde-delta-lifecycle")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="8" y="16" width="58" height="68" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.6" />
        <text x="37" y="42" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--text-primary)">Produk</text>
        <text x="37" y="57" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Standar HQ</text>
        <text x="37" y="71" textAnchor="middle" fontSize="7.5" fill="var(--text-muted)">Demo Bersih</text>

        <path d="M67 50 H78" stroke="var(--amber)" strokeWidth="2" />

        <rect x="79" y="12" width="64" height="76" rx="9" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.9" />
        <text x="111" y="34" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">The Delta</text>
        <text x="111" y="50" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--text-primary)">FDE Field</text>
        <text x="111" y="64" textAnchor="middle" fontSize="7.5" fill="var(--text-secondary)">Audit + Bridge</text>
        <text x="111" y="77" textAnchor="middle" fontSize="7.5" fill="var(--amber)">Evals + ROI</text>

        <path d="M144 50 H155" stroke="var(--sage)" strokeWidth="2" />

        <rect x="156" y="16" width="56" height="68" rx="8" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="184" y="42" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--sage)">Klien</text>
        <text x="184" y="57" textAnchor="middle" fontSize="8" fill="var(--text-primary)">Produksi</text>
        <text x="184" y="71" textAnchor="middle" fontSize="7.5" fill="var(--sage)">Lolos UAT</text>

        <text x="110" y="112" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Discover -&gt; Prototype -&gt; Prove Value -&gt; Harden -&gt; Ship</text>
      </svg>
    );
  }

  if (scene.includes("fde-legacy-wrapper")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="8" y="18" width="60" height="72" rx="8" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.7" />
        <text x="38" y="42" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--coral)">Legacy</text>
        <text x="38" y="57" textAnchor="middle" fontSize="8" fill="var(--text-primary)">ERP / DB</text>
        <text x="38" y="73" textAnchor="middle" fontSize="7.5" fill="var(--text-muted)">Sys of Record</text>

        <path d="M69 54 H78" stroke="var(--amber)" strokeWidth="2" />

        <rect x="79" y="14" width="64" height="80" rx="9" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.8" />
        <text x="111" y="37" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">Adapter</text>
        <text x="111" y="53" textAnchor="middle" fontSize="8" fill="var(--text-primary)">Read-Only +</text>
        <text x="111" y="66" textAnchor="middle" fontSize="8" fill="var(--text-primary)">Schema + ACL</text>
        <text x="111" y="81" textAnchor="middle" fontSize="7.5" fill="var(--amber)">Rate Limit</text>

        <path d="M144 54 H153" stroke="var(--sage)" strokeWidth="2" />

        <rect x="154" y="18" width="58" height="72" rx="8" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="183" y="42" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--sage)">AI Layer</text>
        <text x="183" y="57" textAnchor="middle" fontSize="8" fill="var(--text-primary)">Hybrid RAG</text>
        <text x="183" y="73" textAnchor="middle" fontSize="7.5" fill="var(--sage)">Text-to-SQL</text>

        <text x="110" y="114" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Bungkus sistem lama dengan aman; hindari big-bang rewrite</text>
      </svg>
    );
  }

  if (scene.includes("fde-eval-gate")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="8" y="14" width="62" height="74" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.7" />
        <text x="39" y="37" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--text-primary)">Golden</text>
        <text x="39" y="52" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Dataset</text>
        <text x="39" y="68" textAnchor="middle" fontSize="7.5" fill="var(--amber)">30-50+ Kasus</text>

        <path d="M71 51 H79" stroke="var(--amber)" strokeWidth="2" />

        <rect x="80" y="14" width="62" height="74" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.8" />
        <text x="111" y="37" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--amber)">Eval +</text>
        <text x="111" y="52" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--text-primary)">Traces</text>
        <text x="111" y="68" textAnchor="middle" fontSize="7.5" fill="var(--amber)">Recall + Judge</text>

        <path d="M143 51 H151" stroke="var(--sage)" strokeWidth="2" />

        <rect x="152" y="14" width="60" height="74" rx="8" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="182" y="37" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--sage)">Shadow</text>
        <text x="182" y="52" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--text-primary)">-&gt; UAT</text>
        <text x="182" y="68" textAnchor="middle" fontSize="7.5" fill="var(--sage)">Day 2 Ops</text>

        <text x="110" y="112" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Tidak ada perubahan prompt/model tanpa lulus Eval Gate</text>
      </svg>
    );
  }

  if (scene.includes("fde-inference-budget")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="10" y="12" width="96" height="42" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.7" />
        <text x="58" y="30" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">Prefill / Cache</text>
        <text x="58" y="45" textAnchor="middle" fontSize="8" fill="var(--text-primary)">TTFT Cepat + Prefix</text>

        <rect x="114" y="12" width="96" height="42" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.7" />
        <text x="162" y="30" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--text-primary)">Decode / vLLM</text>
        <text x="162" y="45" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">PagedAttn + FP8/INT4</text>

        <rect x="10" y="62" width="200" height="34" rx="8" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="110" y="77" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--sage)">Target Budget: Voice &lt;800ms · Chat &lt;2s</text>
        <text x="110" y="90" textAnchor="middle" fontSize="7.5" fill="var(--text-primary)">Streaming Chunk + Barge-in Truncation</text>

        <text x="110" y="116" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Kendalikan biaya token, VRAM &amp; latensi sebelum skala penuh</text>
      </svg>
    );
  }

  // Hand-drawn chalk/whiteboard stickman & sketch style matching Ciel dark/light tokens
  if (scene.includes("stocks-basket")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        {/* Left: Basket of 500 ETFs */}
        <rect x="12" y="18" width="90" height="86" rx="10" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="57" y="34" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--sage)">ETF Indeks</text>
        <rect x="24" y="44" width="14" height="24" rx="2.5" fill="none" stroke="var(--sage)" strokeWidth="1.6" />
        <rect x="42" y="39" width="14" height="29" rx="2.5" fill="none" stroke="var(--sage)" strokeWidth="1.6" />
        <rect x="60" y="46" width="14" height="22" rx="2.5" fill="none" stroke="var(--sage)" strokeWidth="1.6" />
        <rect x="78" y="42" width="14" height="26" rx="2.5" fill="none" stroke="var(--sage)" strokeWidth="1.6" />
        <path d="M20 72 H94 L88 86 H26 Z" fill="var(--surface)" stroke="var(--sage)" strokeWidth="1.6" />
        <text x="57" y="98" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="var(--text-secondary)">500 Bisnis (Stabil)</text>
        {/* Right: Single Stock */}
        <rect x="118" y="18" width="90" height="86" rx="10" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.8" />
        <text x="163" y="34" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--amber)">Saham Satuan</text>
        <rect x="148" y="42" width="30" height="38" rx="3.5" fill="var(--surface)" stroke="var(--amber)" strokeWidth="1.8" />
        <path d="M155 50 H159 M167 50 H171 M155 58 H159 M167 58 H171 M155 66 H159 M167 66 H171" stroke="var(--amber)" strokeWidth="1.6" strokeLinecap="round" />
        <text x="163" y="98" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="var(--text-secondary)">1 Bisnis (Fokus)</text>
      </svg>
    );
  }

  if (scene.includes("stocks-overlap")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <circle cx="80" cy="64" r="42" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="2" />
        <circle cx="140" cy="64" r="42" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="2" />
        <text x="58" y="59" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--sage)">VOO</text>
        <text x="58" y="72" textAnchor="middle" fontSize="8" fill="var(--text-muted)">500 Saham</text>
        <text x="162" y="59" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--amber)">QQQM</text>
        <text x="162" y="72" textAnchor="middle" fontSize="8" fill="var(--text-muted)">100 Tech</text>
        <rect x="86" y="49" width="48" height="30" rx="7" fill="var(--surface)" stroke="var(--amber)" strokeWidth="1.5" />
        <text x="110" y="62" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--text-primary)">OVERLAP</text>
        <text x="110" y="73" textAnchor="middle" fontSize="7.5" fill="var(--amber)">Big Tech</text>
        <text x="110" y="118" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">AAPL · MSFT · NVDA ada di keduanya</text>
      </svg>
    );
  }

  if (scene.includes("stocks-spread")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="14" y="26" width="72" height="58" rx="10" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.8" />
        <text x="50" y="45" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--coral)">BID (Jual)</text>
        <text x="50" y="65" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text-primary)">$329.03</text>
        <rect x="134" y="26" width="72" height="58" rx="10" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="170" y="45" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--sage)">ASK (Beli)</text>
        <text x="170" y="65" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text-primary)">$329.97</text>
        <path d="M90 55 H130" stroke="var(--amber)" strokeWidth="2.2" strokeDasharray="3 2" />
        <path d="M94 50 L89 55 L94 60 M126 50 L131 55 L126 60" fill="none" stroke="var(--amber)" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="82" y="92" width="56" height="20" rx="6" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.4" />
        <text x="110" y="105" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--amber)">SPREAD</text>
      </svg>
    );
  }

  if (scene.includes("stocks-radar") || scene.includes("stocks-copilot")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="14" y="20" width="76" height="72" rx="10" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.8" />
        <text x="52" y="37" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--amber)">
          {scene.includes("copilot") ? "AI / MCP" : "TradingView"}
        </text>
        <path d="M24 74 L38 60 L50 66 L66 48 L78 54" fill="none" stroke="var(--sage)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <text x="52" y="85" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Riset &amp; Chart</text>
        <path d="M96 56 H122" stroke="var(--text-muted)" strokeWidth="2" strokeDasharray="4 3" />
        <path d="M117 51 L123 56 L117 61" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" />
        <rect x="130" y="20" width="76" height="72" rx="10" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="168" y="37" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--sage)">Gotrade</text>
        <circle cx="168" cy="57" r="11" fill="var(--surface)" stroke="var(--sage)" strokeWidth="1.8" />
        <path d="M163 57 L167 61 L174 53" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" />
        <text x="168" y="85" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Eksekusi Manual</text>
        <text x="110" y="114" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Pisahkan ruang analisis dari klik Buy/Sell</text>
      </svg>
    );
  }

  if (scene.includes("stocks-candle")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        {/* Bullish */}
        <line x1="62" y1="18" x2="62" y2="100" stroke="var(--sage)" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="46" y="36" width="32" height="44" rx="4" fill="var(--sage)" />
        <text x="62" y="116" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--sage)">Bullish (+)</text>
        <text x="20" y="42" fontSize="8" fill="var(--text-muted)">Close</text>
        <text x="20" y="80" fontSize="8" fill="var(--text-muted)">Open</text>
        {/* Bearish */}
        <line x1="158" y1="18" x2="158" y2="100" stroke="var(--coral)" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="142" y="36" width="32" height="44" rx="4" fill="var(--coral)" />
        <text x="158" y="116" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--coral)">Bearish (-)</text>
        <text x="180" y="24" fontSize="8" fill="var(--text-muted)">High</text>
        <text x="180" y="100" fontSize="8" fill="var(--text-muted)">Low</text>
      </svg>
    );
  }

  if (scene.includes("stocks-blueprint")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="34" y="16" width="152" height="52" rx="7" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="110" y="40" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--sage)">TARGET PROFIT (+2R)</text>
        <text x="110" y="55" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">2x lebih besar dari risiko</text>
        <line x1="24" y1="68" x2="196" y2="68" stroke="var(--amber)" strokeWidth="2.4" />
        <rect x="34" y="68" width="152" height="32" rx="7" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.8" />
        <text x="110" y="88" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--coral)">STOP-LOSS (-1R)</text>
        <text x="110" y="116" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--amber)">Rasio Risk : Reward = 1 : 2</text>
      </svg>
    );
  }

  if (scene.includes("stocks-funnel")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="20" y="14" width="180" height="22" rx="6" fill="var(--elevated)" stroke="var(--border-default)" strokeWidth="1.6" />
        <text x="110" y="29" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-primary)">1. Revenue (Omzet Kotor)</text>
        <rect x="38" y="42" width="144" height="22" rx="6" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="110" y="57" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--amber)">2. Gross Profit (Margin)</text>
        <rect x="56" y="70" width="108" height="22" rx="6" fill="var(--surface)" stroke="var(--amber-border)" strokeWidth="1.6" />
        <text x="110" y="85" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text-secondary)">3. Operating Income</text>
        <rect x="72" y="98" width="76" height="22" rx="6" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="110" y="113" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--sage)">4. Net Income</text>
      </svg>
    );
  }

  if (scene.includes("stocks-pizza")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <circle cx="62" cy="56" r="34" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="2" />
        <line x1="62" y1="22" x2="62" y2="90" stroke="var(--amber)" strokeWidth="1.5" />
        <line x1="28" y1="56" x2="96" y2="56" stroke="var(--amber)" strokeWidth="1.5" />
        <text x="62" y="106" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--amber)">4 Iris (Rp50rb/iris)</text>
        <text x="62" y="118" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Total Rp200rb</text>

        <circle cx="158" cy="56" r="34" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="2" />
        <line x1="158" y1="22" x2="158" y2="90" stroke="var(--coral)" strokeWidth="1.2" />
        <line x1="124" y1="56" x2="192" y2="56" stroke="var(--coral)" strokeWidth="1.2" />
        <line x1="134" y1="32" x2="182" y2="80" stroke="var(--coral)" strokeWidth="1.2" />
        <line x1="182" y1="32" x2="134" y2="80" stroke="var(--coral)" strokeWidth="1.2" />
        <text x="158" y="106" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--coral)">40 Iris (Rp10rb/iris)</text>
        <text x="158" y="118" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Total Rp400rb (2x Mahal!)</text>
      </svg>
    );
  }

  if (scene.includes("stocks-stairs")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <path d="M18 96 L42 64 L58 78 L84 42 L100 56 L124 24" fill="none" stroke="var(--sage)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <text x="42" y="57" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--sage)">HH</text>
        <text x="58" y="91" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--sage)">HL</text>
        <text x="84" y="35" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--sage)">HH</text>
        <text x="72" y="114" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--sage)">Uptrend (Ikuti)</text>

        <path d="M136 30 L154 66 L168 50 L186 86 L198 72 L208 100" fill="none" stroke="var(--coral)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <text x="168" y="43" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--coral)">LH</text>
        <text x="186" y="99" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--coral)">LL</text>
        <text x="172" y="114" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--coral)">Downtrend (Tunggu)</text>
      </svg>
    );
  }

  if (scene.includes("stocks-floor")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <line x1="16" y1="64" x2="204" y2="64" stroke="var(--amber)" strokeWidth="2.2" strokeDasharray="5 3" />
        <path d="M22 98 L48 68 L74 92 L114 34 L142 60 L188 24" fill="none" stroke="var(--sage)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="142" cy="60" r="5" fill="var(--amber)" />
        <text x="54" y="54" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--coral)">Resistance (Atap)</text>
        <text x="162" y="80" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--sage)">Retest = Support Baru</text>
        <text x="110" y="115" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Break &amp; Retest (Role Reversal)</text>
      </svg>
    );
  }

  if (scene.includes("stocks-river")) {
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <path d="M16 96 Q80 80 130 62 T206 34" fill="none" stroke="var(--amber)" strokeWidth="3" strokeLinecap="round" />
        <path d="M16 86 L42 64 L64 76 L94 48 L120 60 L152 34 L178 44 L204 20" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <text x="160" y="72" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">Arus MA200</text>
        <text x="72" y="34" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--sage)">Harga di Atas MA200</text>
        <text x="110" y="115" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Berenang searah tren utama lebih ringan</text>
      </svg>
    );
  }

  if (scene.includes("stocks-sizing") || scene.includes("stocks-mirror") || scene.includes("stocks-earnings") || scene.includes("stocks-blackbox")) {
    const labelTop = scene.includes("mirror")
      ? "10-Q (Spion) vs Chart (Depan)"
      : scene.includes("earnings")
      ? "Ekspektasi + Guidance"
      : scene.includes("blackbox")
      ? "Black Box Jurnal (Memory)"
      : "Perisai Max Risk 1-2%";
    const leftTitle = scene.includes("mirror")
      ? "10-Q"
      : scene.includes("earnings")
      ? "Actual"
      : scene.includes("blackbox")
      ? "Tesis"
      : "SL Ketat";
    const rightTitle = scene.includes("mirror")
      ? "Tren Harga"
      : scene.includes("earnings")
      ? "Guidance"
      : scene.includes("blackbox")
      ? "Evaluasi R"
      : "SL Lebar";
    return (
      <svg viewBox="0 0 220 128" aria-hidden="true" className="w-full h-full">
        <rect x="16" y="14" width="188" height="24" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="110" y="30" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--amber)">{labelTop}</text>
        <rect x="18" y="48" width="84" height="58" rx="10" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
        <text x="60" y="70" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--sage)">{leftTitle}</text>
        <text x="60" y="88" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">
          {scene.includes("sizing") ? "Porsi Normal" : scene.includes("blackbox") ? "Catat Sebelum Buy" : "Data Masa Lalu"}
        </text>
        <rect x="118" y="48" width="84" height="58" rx="10" fill="var(--coral-tint)" stroke="var(--coral)" strokeWidth="1.8" />
        <text x="160" y="70" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--coral)">{rightTitle}</text>
        <text x="160" y="88" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">
          {scene.includes("sizing") ? "Porsi Diperkecil" : scene.includes("blackbox") ? "Audit Post-Mortem" : "Penentu Arah"}
        </text>
      </svg>
    );
  }

  if (scene.includes("split") || scene.includes("choice")) {
    return (
      <svg viewBox="0 0 180 112" aria-hidden="true" className="w-full h-full">
        {/* Shared brain cloud at top */}
        <path
          d="M72 22 C66 15, 76 8, 86 11 C94 6, 108 10, 108 20 C115 24, 111 35, 101 34 L77 34 C68 34, 65 26, 72 22 Z"
          fill="var(--amber-tint)"
          stroke="var(--amber)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text x="90" y="25" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--amber)">
          Otak Sama
        </text>
        {/* Hand-drawn arrows */}
        <path d="M76 35 Q52 44 42 54" fill="none" stroke="var(--text-muted)" strokeWidth="1.8" strokeDasharray="3 2.5" strokeLinecap="round" />
        <path d="M39 49 L41 55 L47 53" fill="none" stroke="var(--text-muted)" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M104 35 Q128 44 138 54" fill="none" stroke="var(--text-muted)" strokeWidth="1.8" strokeDasharray="3 2.5" strokeLinecap="round" />
        <path d="M133 53 L139 55 L141 49" fill="none" stroke="var(--text-muted)" strokeWidth="1.8" strokeLinecap="round" />

        {/* Left stickman with phone */}
        <circle cx="34" cy="64" r="6.5" fill="none" stroke="var(--text-primary)" strokeWidth="1.9" />
        <path d="M34 71 L34 89 M34 76 L24 83 M34 76 L45 81 M34 89 L26 103 M34 89 L42 103" fill="none" stroke="var(--text-primary)" strokeWidth="1.9" strokeLinecap="round" />
        <rect x="45" y="75" width="9" height="14" rx="2" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.5" />
        <text x="36" y="110" textAnchor="middle" fontSize="8" fill="var(--text-muted)">
          Chat 24/7
        </text>

        {/* Right stickman at coding desk */}
        <circle cx="136" cy="64" r="6.5" fill="none" stroke="var(--sage)" strokeWidth="1.9" />
        <path d="M136 71 L136 89 M136 76 L124 83 M136 76 L148 82 M136 89 L129 103 M136 89 L143 103" fill="none" stroke="var(--sage)" strokeWidth="1.9" strokeLinecap="round" />
        <rect x="147" y="73" width="18" height="13" rx="2.5" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.5" />
        <path d="M150 78 L155 78 M150 82 L160 82" stroke="var(--sage)" strokeWidth="1.4" strokeLinecap="round" />
        <text x="142" y="110" textAnchor="middle" fontSize="8" fill="var(--sage)">
          IDE Coding
        </text>
      </svg>
    );
  }

  if (scene.includes("pipeline") || scene.includes("flow") || scene.includes("prototype")) {
    return (
      <svg viewBox="0 0 180 112" aria-hidden="true" className="w-full h-full">
        {/* Stickman sketching cardboard model before brick house */}
        <circle cx="28" cy="52" r="6.5" fill="none" stroke="var(--text-primary)" strokeWidth="1.9" />
        <path d="M28 59 L28 79 M28 65 L18 73 M28 65 L42 68 M28 79 L21 95 M28 79 L35 95" fill="none" stroke="var(--text-primary)" strokeWidth="1.9" strokeLinecap="round" />
        {/* Step 1: Sketch paper */}
        <path d="M47 58 L68 56 L66 78 L45 80 Z" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M51 66 L57 61 L63 66 M53 66 L53 74 L61 74 L61 66" fill="none" stroke="var(--amber)" strokeWidth="1.4" strokeLinecap="round" />
        <text x="57" y="92" textAnchor="middle" fontSize="8" fill="var(--amber)">
          1. Maket
        </text>

        {/* Doodle arrow */}
        <path d="M73 67 Q85 60 96 66" fill="none" stroke="var(--text-muted)" strokeWidth="1.8" strokeDasharray="3 2" strokeLinecap="round" />
        <path d="M92 62 L97 66 L92 70" fill="none" stroke="var(--text-muted)" strokeWidth="1.8" strokeLinecap="round" />

        {/* Step 2: Solid house */}
        <path d="M108 56 L128 42 L148 56 V80 H108 Z" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.9" strokeLinejoin="round" />
        <rect x="123" y="64" width="10" height="16" rx="1.5" fill="none" stroke="var(--sage)" strokeWidth="1.5" />
        <path d="M155 48 L161 54 L170 42" fill="none" stroke="var(--sage)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <text x="128" y="92" textAnchor="middle" fontSize="8" fill="var(--sage)">
          2. Bangun
        </text>
      </svg>
    );
  }

  if (scene.includes("layer")) {
    return (
      <svg viewBox="0 0 180 112" aria-hidden="true" className="w-full h-full">
        {/* Stickman pointing at stacked sketch boxes */}
        <circle cx="30" cy="54" r="6.5" fill="none" stroke="var(--text-primary)" strokeWidth="1.9" />
        <path d="M30 61 L30 81 M30 67 L20 75 M30 67 L46 60 M30 81 L23 96 M30 81 L37 96" fill="none" stroke="var(--text-primary)" strokeWidth="1.9" strokeLinecap="round" />
        <rect x="64" y="20" width="90" height="19" rx="5" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.7" />
        <text x="109" y="32" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--sage)">Lapisan Atas (UI)</text>
        <rect x="64" y="46" width="90" height="19" rx="5" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.8" />
        <text x="109" y="58" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--amber)">Logika &amp; Aturan</text>
        <rect x="64" y="72" width="90" height="19" rx="5" fill="var(--elevated)" stroke="var(--border-default)" strokeWidth="1.7" />
        <text x="109" y="84" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Data / Fondasi</text>
      </svg>
    );
  }

  if (scene.includes("cloud") || scene.includes("vps")) {
    return (
      <svg viewBox="0 0 180 112" aria-hidden="true" className="w-full h-full">
        {/* Stickman relaxing with phone while remote server works 24/7 */}
        <circle cx="32" cy="56" r="6.5" fill="none" stroke="var(--text-primary)" strokeWidth="1.9" />
        <path d="M32 63 L32 82 M32 69 L22 76 M32 69 L45 72 M32 82 L25 97 M32 82 L39 97" fill="none" stroke="var(--text-primary)" strokeWidth="1.9" strokeLinecap="round" />
        <rect x="46" y="65" width="10" height="16" rx="2" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.5" />
        <text x="34" y="106" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Kamu (HP)</text>

        {/* Dashed wireless arc */}
        <path d="M62 66 Q90 46 116 56" fill="none" stroke="var(--amber)" strokeWidth="1.8" strokeDasharray="4 3" strokeLinecap="round" />
        <path d="M111 52 L117 56 L112 61" fill="none" stroke="var(--amber)" strokeWidth="1.8" strokeLinecap="round" />

        {/* Server cloud box */}
        <path
          d="M118 38 C112 31, 123 23, 134 26 C142 20, 157 24, 156 35 C163 39, 159 48, 150 48 H123 C115 48, 112 41, 118 38 Z"
          fill="var(--sage-tint)"
          stroke="var(--sage)"
          strokeWidth="1.6"
        />
        <rect x="122" y="52" width="32" height="34" rx="5" fill="var(--elevated)" stroke="var(--amber-border)" strokeWidth="1.8" />
        <circle cx="131" cy="63" r="2.5" fill="var(--sage)" />
        <line x1="138" y1="63" x2="148" y2="63" stroke="var(--text-muted)" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="128" y1="74" x2="148" y2="74" stroke="var(--text-muted)" strokeWidth="1.8" strokeLinecap="round" />
        <text x="138" y="100" textAnchor="middle" fontSize="8" fill="var(--sage)">Server 24 Jam</text>
      </svg>
    );
  }

  if (scene.includes("shield") || scene.includes("check")) {
    return (
      <svg viewBox="0 0 180 112" aria-hidden="true" className="w-full h-full">
        {/* Inspector stickman with magnifying glass checking work */}
        <circle cx="38" cy="52" r="6.5" fill="none" stroke="var(--text-primary)" strokeWidth="1.9" />
        <path d="M38 59 L38 79 M38 65 L27 73 M38 65 L54 63 M38 79 L31 95 M38 79 L45 95" fill="none" stroke="var(--text-primary)" strokeWidth="1.9" strokeLinecap="round" />
        {/* Magnifying glass */}
        <circle cx="62" cy="58" r="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.9" />
        <line x1="68" y1="64" x2="75" y2="71" stroke="var(--amber)" strokeWidth="2" strokeLinecap="round" />
        {/* Checklist board */}
        <rect x="92" y="24" width="64" height="62" rx="7" fill="var(--surface)" stroke="var(--sage)" strokeWidth="1.8" />
        <path d="M103 42 L108 47 L116 37" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" />
        <line x1="122" y1="43" x2="145" y2="43" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" />
        <path d="M103 60 L108 65 L116 55" fill="none" stroke="var(--sage)" strokeWidth="2" strokeLinecap="round" />
        <line x1="122" y1="61" x2="145" y2="61" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" />
        <path d="M104 75 L112 81 M112 75 L104 81" fill="none" stroke="var(--coral)" strokeWidth="2" strokeLinecap="round" />
        <line x1="122" y1="78" x2="140" y2="78" stroke="var(--coral)" strokeWidth="1.8" strokeLinecap="round" />
        <text x="124" y="102" textAnchor="middle" fontSize="8" fill="var(--sage)">Cek Sebelum Jadi</text>
      </svg>
    );
  }

  // Default: Stickman Brain + Hands/Tools sketch
  return (
    <svg viewBox="0 0 180 112" aria-hidden="true" className="w-full h-full">
      {/* Thought bubble brain */}
      <path
        d="M84 22 C79 16, 89 10, 97 14 C104 9, 116 13, 115 22 C121 25, 118 35, 109 34 H88 C80 34, 78 26, 84 22 Z"
        fill="var(--amber-tint)"
        stroke="var(--amber)"
        strokeWidth="1.8"
      />
      <text x="99" y="26" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--amber)">Otak</text>
      <circle cx="76" cy="39" r="2.2" fill="var(--amber)" />
      <circle cx="67" cy="45" r="1.6" fill="var(--amber)" />

      {/* Stickman with wrench/tool */}
      <circle cx="52" cy="54" r="7" fill="none" stroke="var(--text-primary)" strokeWidth="2" />
      <path d="M52 61 L52 84 M52 68 L36 74 M52 68 L74 66 M52 84 L43 102 M52 84 L61 102" fill="none" stroke="var(--text-primary)" strokeWidth="2" strokeLinecap="round" />
      {/* Tool box */}
      <rect x="82" y="60" width="44" height="28" rx="6" fill="var(--sage-tint)" stroke="var(--sage)" strokeWidth="1.8" />
      <path d="M97 60 V55 H111 V60" fill="none" stroke="var(--sage)" strokeWidth="1.8" />
      <text x="104" y="77" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--sage)">Tools</text>
      <path d="M132 74 L148 74" stroke="var(--amber)" strokeWidth="1.8" strokeDasharray="3 2" strokeLinecap="round" />
      <rect x="148" y="64" width="20" height="20" rx="4" fill="var(--elevated)" stroke="var(--amber)" strokeWidth="1.6" />
      <path d="M153 74 L157 78 L164 69" fill="none" stroke="var(--amber)" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function InlineDiagramCard({
  title,
  nodes,
}: {
  title: string;
  nodes: LessonDiagramNode[];
}) {
  const compactChain = nodes.length >= 4;
  return (
    <figure className="my-2 rounded-2xl bg-[var(--amber-tint)]/45 border border-[var(--amber-border)] p-4 sm:p-5 space-y-3.5">
      <figcaption className="text-xs font-bold text-center text-[var(--text-primary)] tracking-tight">
        {title}
      </figcaption>
      <div
        className={`flex flex-col sm:flex-row items-center justify-center gap-2 ${
          compactChain ? "sm:flex-nowrap sm:overflow-x-auto" : "sm:flex-wrap sm:gap-2.5"
        }`}
      >
        {nodes.map((node, idx) => (
          <React.Fragment key={node.id}>
            <div
              className={`w-full sm:w-auto ${
                compactChain
                  ? "sm:flex-1 sm:min-w-[104px] px-2.5 py-2 text-[11px]"
                  : "sm:min-w-[132px] max-w-[230px] px-3.5 py-2.5 text-xs"
              } rounded-xl text-center font-bold leading-snug shadow-xs text-balance ${getDiagramNodeTone(
                node.tone
              )}`}
            >
              {node.label}
            </div>
            {idx < nodes.length - 1 ? (
              <>
                <ArrowRight
                  aria-hidden="true"
                  className="hidden sm:block w-3.5 h-3.5 text-[var(--amber)] shrink-0"
                />
                <ArrowDown
                  aria-hidden="true"
                  className="sm:hidden w-3.5 h-3.5 text-[var(--amber)] shrink-0"
                />
              </>
            ) : null}
          </React.Fragment>
        ))}
      </div>
    </figure>
  );
}

function AnalogyCard({
  title,
  scene,
  concept,
  metaphor,
  takeaway,
  calloutClass,
  onZoom,
}: {
  title: string;
  scene: string;
  concept: string;
  metaphor: string;
  takeaway?: string;
  calloutClass: string;
  onZoom?: () => void;
}) {
  return (
    <section className="my-4 rounded-2xl border border-[var(--amber-border)] bg-[var(--inset)] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="space-y-1.5 min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[10px] font-mono uppercase tracking-wider text-[var(--amber)] font-semibold">
            <Lightbulb className="w-3 h-3" />
            <span>Ilustrasi &amp; Analogi</span>
          </span>
          <h4 className="text-base sm:text-lg font-bold text-[var(--text-primary)] leading-snug">
            {title}
          </h4>
        </div>
        {onZoom ? (
          <button
            type="button"
            onClick={onZoom}
            aria-label={`Perbesar ilustrasi: ${title}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--amber)] cursor-pointer transition-colors shrink-0"
          >
            <ZoomIn className="w-3.5 h-3.5 text-[var(--amber)]" />
            <span>Perbesar</span>
          </button>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onZoom}
        aria-label={`Lihat ilustrasi lebih besar: ${title}`}
        className="group w-full max-w-2xl mx-auto h-52 sm:h-64 rounded-xl bg-[var(--surface)] border border-dashed border-[var(--amber-border)] hover:border-[var(--amber)] p-3 sm:p-4 flex items-center justify-center cursor-zoom-in transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
      >
        <div className="w-full h-full transition-transform duration-200 group-hover:scale-[1.01] motion-reduce:transition-none">
          <AnalogyIllustrationSvg scene={scene} />
        </div>
      </button>

      <div
        className={`grid gap-3 ${
          concept && metaphor ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {concept ? (
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-3.5 space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Konsep Teknis
            </div>
            <p className={`text-[var(--text-secondary)] ${calloutClass}`}>
              {renderInline(concept)}
            </p>
          </div>
        ) : null}

        {metaphor ? (
          <div className="rounded-xl bg-[var(--amber-tint)]/55 border border-[var(--amber-border)] p-3.5 space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--amber)] font-semibold">
              Bayangkan Seperti Ini
            </div>
            <p className={`text-[var(--text-primary)] ${calloutClass}`}>
              {renderInline(metaphor)}
            </p>
          </div>
        ) : null}
      </div>

      {takeaway ? (
        <div className="rounded-xl bg-[var(--sage-tint)]/65 border border-[var(--sage-border)] px-3.5 py-2.5 text-xs text-[var(--sage)] font-medium leading-relaxed">
          <strong className="font-bold">Intinya: </strong>
          {renderInline(takeaway)}
        </div>
      ) : null}
    </section>
  );
}

function CodeBlock({
  lang,
  code,
  fontSize,
}: {
  lang: string;
  code: string;
  fontSize: LessonFontSize;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard?.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div className="my-1.5 rounded-2xl overflow-hidden border border-[var(--border-default)] bg-[var(--code-bg)]">
      <div className="px-4 py-2 border-b border-white/10 flex items-center justify-between text-[11px] font-mono text-[#A6A0B8]">
        <span>{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Salin kode"
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/5 hover:bg-white/10 text-[10px] text-[#E6E2EE] cursor-pointer transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-[var(--sage)]" />
              <span>Disalin</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Salin</span>
            </>
          )}
        </button>
      </div>
      <div className={`p-4 overflow-x-auto font-mono leading-[1.7] text-[#EBD282] ${CODE_FONT[fontSize]}`}>
        {code.split("\n").map((line, lIdx) => (
          <div key={lIdx} className="flex gap-3">
            <span className="select-none text-[#78728C] w-5 text-right shrink-0">
              {lIdx + 1}
            </span>
            <span className="whitespace-pre">{line || " "}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const FONT_SCALE: Record<
  LessonFontSize,
  {
    body: string;
    h1: string;
    h2: string;
    h3: string;
    h4: string;
    callout: string;
    table: string;
  }
> = {
  sm: {
    body: "text-[0.94rem] leading-[1.72]",
    h1: "text-[1.42rem] font-bold tracking-tight text-[var(--text-primary)] text-balance",
    h2: "text-[1.12rem] font-bold tracking-tight text-[var(--text-primary)] !mt-7 !mb-1.5 text-balance",
    h3: "text-[0.98rem] font-semibold text-[var(--text-primary)] !mt-5 !mb-1 text-balance",
    h4: "text-[0.92rem] font-semibold text-[var(--text-primary)] !mt-4 !mb-1 text-balance",
    callout: "text-[0.9rem] leading-[1.7]",
    table: "text-[0.88rem]",
  },
  base: {
    body: "text-[1.06rem] leading-[1.8]",
    h1: "text-[1.6rem] font-bold tracking-tight text-[var(--text-primary)] text-balance",
    h2: "text-[1.24rem] font-bold tracking-tight text-[var(--text-primary)] !mt-8 !mb-2 text-balance",
    h3: "text-[1.08rem] font-semibold text-[var(--text-primary)] !mt-6 !mb-1.5 text-balance",
    h4: "text-[1rem] font-semibold text-[var(--text-primary)] !mt-4 !mb-1 text-balance",
    callout: "text-[0.98rem] leading-[1.75]",
    table: "text-[0.95rem]",
  },
  lg: {
    body: "text-[1.18rem] leading-[1.85]",
    h1: "text-[1.85rem] font-bold tracking-tight text-[var(--text-primary)] text-balance",
    h2: "text-[1.38rem] font-bold tracking-tight text-[var(--text-primary)] !mt-9 !mb-2.5 text-balance",
    h3: "text-[1.2rem] font-semibold text-[var(--text-primary)] !mt-7 !mb-2 text-balance",
    h4: "text-[1.1rem] font-semibold text-[var(--text-primary)] !mt-5 !mb-1.5 text-balance",
    callout: "text-[1.08rem] leading-[1.8]",
    table: "text-[1.05rem]",
  },
};

export function MarkdownLesson({
  markdown,
  fontSize = "base",
  skipLeadingH1 = false,
}: MarkdownLessonProps) {
  const [lightboxMedia, setLightboxMedia] = useState<{
    src?: string;
    svgScene?: string;
    alt: string;
  } | null>(null);
  const parsed = parseMarkdownBlocks(markdown);
  const blocks =
    skipLeadingH1 && parsed[0]?.kind === "heading" && parsed[0].level === 1
      ? parsed.slice(1)
      : parsed;
  const scale = FONT_SCALE[fontSize];

  return (
    <>
    <div className={`space-y-4.5 ${scale.body} text-pretty`}>
      {blocks.map((b, idx) => {
        if (b.kind === "heading") {
          const baseCls =
            b.level === 1
              ? scale.h1
              : b.level === 2
              ? scale.h2
              : b.level === 3
              ? scale.h3
              : scale.h4;
          const cls = idx === 0 ? `${baseCls} !mt-0` : baseCls;
          const HeadingTag =
            b.level === 1 ? "h1" : b.level === 2 ? "h2" : b.level === 3 ? "h3" : "h4";
          return (
            <HeadingTag key={idx} className={cls}>
              {renderInline(b.text)}
            </HeadingTag>
          );
        }
        if (b.kind === "code") {
          if (b.lang.trim().toLowerCase() === "chess") {
            return <ChessLessonStepper key={idx} rawConfig={b.code} />;
          }
          return <CodeBlock key={idx} lang={b.lang} code={b.code} fontSize={fontSize} />;
        }
        if (b.kind === "diagram") {
          return <InlineDiagramCard key={idx} title={b.title} nodes={b.nodes} />;
        }
        if (b.kind === "analogy") {
          return (
            <AnalogyCard
              key={idx}
              title={b.title}
              scene={b.scene}
              concept={b.concept}
              metaphor={b.metaphor}
              takeaway={b.takeaway}
              calloutClass={scale.callout}
              onZoom={() =>
                setLightboxMedia({
                  svgScene: b.scene,
                  alt: `Ilustrasi & Analogi: ${b.title}`,
                })
              }
            />
          );
        }
        if (b.kind === "divider") {
          return <hr key={idx} className="border-[var(--border-subtle)] my-6" />;
        }
        if (b.kind === "table") {
          return (
            <div
              key={idx}
              className="my-2 overflow-x-auto rounded-2xl border border-[var(--border-default)] bg-[var(--inset)]"
            >
              <table className={`w-full min-w-[460px] border-collapse ${scale.table}`}>
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--elevated)]/70">
                    {b.headers.map((header, hIdx) => (
                      <th
                        key={hIdx}
                        scope="col"
                        className={`px-4 py-3 font-bold text-[var(--text-primary)] tracking-tight min-w-[110px] ${
                          TABLE_ALIGN_CLASS[b.alignments[hIdx] || "left"]
                        }`}
                      >
                        {renderInline(header)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {b.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="hover:bg-[var(--surface)]/55 transition-colors"
                    >
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-4 py-3 align-top text-[var(--text-secondary)] leading-relaxed ${
                            TABLE_ALIGN_CLASS[b.alignments[cIdx] || "left"]
                          }`}
                        >
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (b.kind === "image") {
          return (
            <figure
              key={idx}
              className="my-3 rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-3 sm:p-4 space-y-2.5"
            >
              <button
                type="button"
                onClick={() => setLightboxMedia({ src: b.src, alt: b.alt })}
                aria-label={`Perbesar gambar: ${b.alt || "Ilustrasi materi"}`}
                className="group block w-full rounded-xl overflow-hidden cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--amber)]"
              >
                <img
                  src={b.src}
                  alt={b.alt}
                  className="max-h-[560px] w-full mx-auto rounded-xl object-contain transition-transform duration-200 group-hover:scale-[1.01] motion-reduce:transition-none"
                />
              </button>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                {b.alt ? (
                  <figcaption className="text-xs text-[var(--text-muted)] leading-snug">
                    {b.alt}
                  </figcaption>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setLightboxMedia({ src: b.src, alt: b.alt })}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--amber)] cursor-pointer transition-colors shrink-0"
                >
                  <ZoomIn className="w-3.5 h-3.5 text-[var(--amber)]" />
                  <span>Perbesar</span>
                </button>
              </div>
            </figure>
          );
        }
        if (b.kind === "video") {
          const info = extractVideoEmbed(b.url);
          if (!info) return null;
          return (
            <div
              key={idx}
              className="my-2 rounded-2xl overflow-hidden border border-[var(--border-default)] bg-black aspect-video"
            >
              {info.provider === "youtube" ? (
                <iframe
                  src={info.embedUrl}
                  title="Video Materi"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <video src={info.embedUrl} controls className="w-full h-full" />
              )}
            </div>
          );
        }
        if (b.kind === "callout") {
          return (
            <blockquote
              key={idx}
              className={`my-1.5 pl-4 pr-4 py-3.5 border-l-2 border-[var(--amber)] bg-[var(--amber-tint)]/40 rounded-r-xl text-[var(--text-primary)] ${scale.callout}`}
            >
              {renderInline(b.text)}
            </blockquote>
          );
        }
        if (b.kind === "list") {
          const ListTag = b.ordered ? "ol" : "ul";
          return (
            <ListTag
              key={idx}
              className={`space-y-2.5 pl-5 ${
                b.ordered ? "list-decimal" : "list-disc"
              } text-[var(--text-secondary)]`}
            >
              {b.items.map((item, k) => (
                <li key={k} className="leading-[inherit]">
                  <span>{renderInline(item.text)}</span>
                  {item.children?.length ? (
                    <ul className="mt-2 space-y-1.5 pl-5 list-[circle]">
                      {item.children.map((sub, sIdx) => (
                        <li key={sIdx}>{renderInline(sub)}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ListTag>
          );
        }
        return (
          <p key={idx} className="text-[var(--text-secondary)] leading-[inherit]">
            {renderInline(b.text)}
          </p>
        );
      })}
    </div>
    {lightboxMedia ? (
      <ImageLightbox
        src={lightboxMedia.src}
        svgScene={lightboxMedia.svgScene}
        alt={lightboxMedia.alt}
        onClose={() => setLightboxMedia(null)}
      />
    ) : null}
    </>
  );
}
