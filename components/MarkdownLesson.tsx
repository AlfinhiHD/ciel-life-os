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

const InteractiveLessonDiagram = dynamic(
  () =>
    import("./InteractiveLessonDiagram").then(
      (m) => m.InteractiveLessonDiagram
    ),
  {
    ssr: false,
    loading: () => (
      <div className="my-3 rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-4 text-xs text-[var(--text-muted)]">
        Memuat diagram interaktif...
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

const PAPER_SKETCH_ASSETS = new Set<string>([
  "/assets/learn-net-physical-cables.png",
  "/assets/learn-net-utp-fiber.png",
  "/assets/learn-net-wifi-lan-topology.png",
  "/assets/learn-net-osi-encapsulation.png",
  "/assets/learn-net-tcp-tls-dns.png",
  "/assets/learn-net-debug-case-study.png",
  "/assets/learn-net-cloud-k8s-stack.png",
  "/assets/learn-pc-anatomy-flow.png",
  "/assets/learn-pc-cpu-mobo-map.png",
  "/assets/learn-pc-gpu-tiers.png",
  "/assets/learn-pc-bottleneck-psu.png",
  "/assets/learn-pc-monitor-panels.png",
  "/assets/learn-pc-mouse-keyboard.png",
  "/assets/learn-pc-build-blueprint.png",
]);

function isPaperSketchAsset(src?: string): boolean {
  return Boolean(src && PAPER_SKETCH_ASSETS.has(src));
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
              width: zoom === 1 ? "min(100%, 920px)" : `${Math.round(zoom * 920)}px`,
            }}
            className={`${
              svgScene.includes("net-") ? "aspect-[360/140]" : "aspect-[220/128]"
            } rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-4 sm:p-6 flex items-center justify-center shrink-0 transition-all duration-150 motion-reduce:transition-none`}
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
            className={`rounded-xl object-contain select-none transition-all duration-150 motion-reduce:transition-none ${
              isPaperSketchAsset(src) ? "ciel-paper-sketch" : ""
            }`}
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
      return "bg-[var(--amber-tint)] border border-[var(--amber)] text-[var(--text-primary)]";
    case "sage":
      return "bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-primary)]";
    case "coral":
      return "bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-secondary)] border-dashed";
    case "amber":
    case "warning":
      return "bg-[var(--surface)] border border-[var(--amber-border)] text-[var(--text-primary)]";
    default:
      return "bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-primary)]";
  }
}

function AnalogyIllustrationSvg({ scene }: { scene: string }) {
  // Editorial Swiss PC Hardware & Peripheral SVGs (viewBox 360x140, 92% neutral + 1 accent)
  if (scene.includes("pc-kitchen-flow")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="12" y="28" width="68" height="62" rx="7" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="46" y="54" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">SSD</text>
        <text x="46" y="70" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Kulkas</text>
        <line x1="80" y1="59" x2="98" y2="59" stroke="var(--text-primary)" strokeWidth="1.6" />
        <polygon points="102,59 95,55 95,63" fill="var(--text-primary)" />
        <rect x="103" y="28" width="68" height="62" rx="7" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="137" y="54" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">RAM</text>
        <text x="137" y="70" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Meja Kerja</text>
        <line x1="171" y1="59" x2="189" y2="59" stroke="var(--amber)" strokeWidth="1.8" />
        <polygon points="193,59 186,55 186,63" fill="var(--amber)" />
        <rect x="194" y="24" width="70" height="70" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="229" y="53" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--amber)">CPU</text>
        <text x="229" y="69" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Koki Utama</text>
        <line x1="264" y1="59" x2="280" y2="59" stroke="var(--text-primary)" strokeWidth="1.6" />
        <polygon points="284,59 277,55 277,63" fill="var(--text-primary)" />
        <rect x="285" y="28" width="63" height="62" rx="7" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="316" y="54" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">GPU</text>
        <text x="316" y="70" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Pelukis</text>
        <text x="180" y="120" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Dapur PC bekerja berantai: 1 titik lambat menahan seluruh sajian</text>
      </svg>
    );
  }

  if (scene.includes("pc-cpu-cache")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="22" y="22" width="96" height="74" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="70" y="48" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">RAM</text>
        <text x="70" y="65" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Ruang Arsip</text>
        <text x="70" y="81" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">~60-80 ns</text>
        <line x1="118" y1="59" x2="144" y2="59" stroke="var(--text-muted)" strokeWidth="1.6" strokeDasharray="4 3" />
        <rect x="146" y="18" width="192" height="82" rx="10" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="242" y="38" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--amber)">Di Dalam Chip CPU</text>
        <rect x="160" y="48" width="76" height="40" rx="6" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.2" />
        <text x="198" y="65" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-primary)">Core + IPC</text>
        <text x="198" y="79" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Eksekusi</text>
        <rect x="248" y="48" width="76" height="40" rx="6" fill="var(--surface)" stroke="var(--amber)" strokeWidth="1.2" />
        <text x="286" y="65" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--amber)">L3 Cache</text>
        <text x="286" y="79" textAnchor="middle" fontSize="8" fill="var(--text-primary)">32-96MB</text>
        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">L3 Cache besar (X3D) memangkas bolak-balik ke RAM saat 240Hz</text>
      </svg>
    );
  }

  if (scene.includes("pc-mobo-city")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="24" y="16" width="312" height="86" rx="9" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.5" />
        <rect x="40" y="30" width="84" height="58" rx="6" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.5" />
        <text x="82" y="56" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--amber)">Socket CPU</text>
        <text x="82" y="71" textAnchor="middle" fontSize="8" fill="var(--text-primary)">AM4/AM5/1700</text>
        <rect x="138" y="30" width="52" height="58" rx="5" fill="var(--inset)" stroke="var(--border-default)" strokeWidth="1.2" />
        <text x="164" y="56" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-primary)">RAM</text>
        <text x="164" y="71" textAnchor="middle" fontSize="8" fill="var(--text-muted)">A2+B2</text>
        <rect x="204" y="30" width="118" height="24" rx="5" fill="var(--inset)" stroke="var(--text-primary)" strokeWidth="1.2" />
        <text x="263" y="45" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text-primary)">PCIe x16 (GPU)</text>
        <rect x="204" y="64" width="118" height="24" rx="5" fill="var(--inset)" stroke="var(--border-default)" strokeWidth="1.2" />
        <text x="263" y="79" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text-secondary)">M.2 NVMe (SSD)</text>
        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Jalan tol data motherboard: socket, chipset, VRM, dan jalur PCIe</text>
      </svg>
    );
  }

  if (scene.includes("pc-gpu-painters")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="18" y="24" width="102" height="72" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="69" y="50" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">CPU</text>
        <text x="69" y="66" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">1 Arsitek</text>
        <text x="69" y="81" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Logika rumit</text>
        <line x1="120" y1="60" x2="144" y2="60" stroke="var(--amber)" strokeWidth="1.8" />
        <polygon points="148,60 141,56 141,64" fill="var(--amber)" />
        <rect x="150" y="20" width="192" height="80" rx="9" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="246" y="40" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--amber)">GPU: Ribuan Pelukis Paralel</text>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} x={165 + i * 28} y="50" width="22" height="22" rx="4" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1" />
        ))}
        <text x="246" y="89" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">VRAM = Palet Cat (8GB / 12GB / 16GB)</text>
        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">GPU menggambar jutaan piksel serentak tiap frame ke layar</text>
      </svg>
    );
  }

  if (scene.includes("pc-ram-desk")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="18" y="24" width="144" height="72" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="90" y="46" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">RAM (Volatile)</text>
        <text x="90" y="63" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">Meja Kerja: Super Cepat</text>
        <text x="90" y="79" textAnchor="middle" fontSize="8" fill="var(--text-muted)">DDR4/DDR5 · Dual Channel</text>
        <line x1="162" y1="60" x2="194" y2="60" stroke="var(--amber)" strokeWidth="1.8" />
        <polygon points="198,60 191,56 191,64" fill="var(--amber)" />
        <rect x="198" y="24" width="144" height="72" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="270" y="46" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--amber)">SSD NVMe Gen4</text>
        <text x="270" y="63" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Gudang Permanen Cepat</text>
        <text x="270" y="79" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">500GB - 1TB · PCIe 4.0</text>
        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">RAM penuh memaksa swap ke SSD: gejala alt-tab patah-patah</text>
      </svg>
    );
  }

  if (scene.includes("pc-psu-heart")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="16" y="26" width="84" height="68" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="58" y="56" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">AC PLN</text>
        <text x="58" y="73" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">220V Kasar</text>
        <line x1="100" y1="60" x2="124" y2="60" stroke="var(--amber)" strokeWidth="1.8" />
        <polygon points="128,60 121,56 121,64" fill="var(--amber)" />
        <rect x="129" y="20" width="112" height="80" rx="9" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="185" y="47" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--amber)">PSU Gold</text>
        <text x="185" y="64" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Filter + Proteksi</text>
        <text x="185" y="80" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">OCP / OVP / SCP</text>
        <line x1="241" y1="60" x2="265" y2="60" stroke="var(--text-primary)" strokeWidth="1.8" />
        <polygon points="269,60 262,56 262,64" fill="var(--text-primary)" />
        <rect x="270" y="26" width="76" height="68" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="308" y="56" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">DC Halus</text>
        <text x="308" y="73" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">+12V/5V/3.3V</text>
        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Kualitas proteksi PSU melindungi seluruh investasi PC kamu</text>
      </svg>
    );
  }

  if (scene.includes("pc-bottleneck-funnel")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="20" y="26" width="136" height="68" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="88" y="48" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">1080p 240Hz</text>
        <text x="88" y="65" textAnchor="middle" fontSize="8.5" fill="var(--amber)" fontWeight="600">Leher Sempit di CPU</text>
        <text x="88" y="80" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Butuh IPC &amp; L3 Cache</text>
        <rect x="204" y="26" width="136" height="68" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="272" y="48" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--amber)">1440p / 4K</text>
        <text x="272" y="65" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)" fontWeight="600">Leher Sempit di GPU</text>
        <text x="272" y="80" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Piksel jauh lebih banyak</text>
        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Bottleneck bergantung pada pasangan resolusi &amp; target Hz</text>
      </svg>
    );
  }

  if (scene.includes("pc-monitor-panels")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        {[
          { x: 16, lbl: "IPS", sub: "Akurat", tone: true },
          { x: 102, lbl: "VA", sub: "Kontras", tone: false },
          { x: 188, lbl: "TN", sub: "Pucat", tone: false },
          { x: 274, lbl: "OLED", sub: "0.03ms", tone: false },
        ].map((item) => (
          <g key={item.lbl}>
            <rect
              x={item.x}
              y="22"
              width="72"
              height="60"
              rx="6"
              fill={item.tone ? "var(--amber-tint)" : "var(--surface)"}
              stroke={item.tone ? "var(--amber)" : "var(--border-default)"}
              strokeWidth={item.tone ? "1.6" : "1.3"}
            />
            <text x={item.x + 36} y="50" textAnchor="middle" fontSize="11" fontWeight="700" fill={item.tone ? "var(--amber)" : "var(--text-primary)"}>{item.lbl}</text>
            <text x={item.x + 36} y="67" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">{item.sub}</text>
            <line x1={item.x + 36} y1="82" x2={item.x + 36} y2="94" stroke="var(--border-default)" strokeWidth="2.5" />
            <line x1={item.x + 22} y1="94" x2={item.x + 50} y2="94" stroke="var(--border-default)" strokeWidth="2.5" />
          </g>
        ))}
        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Lenovo Legion 24-10 memakai Fast IPS 240Hz 0.5ms MPRT</text>
      </svg>
    );
  }

  if (scene.includes("pc-mouse-grip")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        {[
          { x: 18, lbl: "Palm", sub: "Telapak penuh", hi: false },
          { x: 132, lbl: "Claw", sub: "Punuk belakang", hi: true },
          { x: 246, lbl: "Fingertip", sub: "Ringan & pendek", hi: false },
        ].map((g) => (
          <g key={g.lbl}>
            <rect
              x={g.x}
              y="22"
              width="96"
              height="74"
              rx="10"
              fill={g.hi ? "var(--amber-tint)" : "var(--surface)"}
              stroke={g.hi ? "var(--amber)" : "var(--border-default)"}
              strokeWidth={g.hi ? "1.6" : "1.3"}
            />
            <text x={g.x + 48} y="53" textAnchor="middle" fontSize="11" fontWeight="700" fill={g.hi ? "var(--amber)" : "var(--text-primary)"}>{g.lbl}</text>
            <text x={g.x + 48} y="73" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">{g.sub}</text>
          </g>
        ))}
        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Bentuk &amp; bobot menentukan kenyamanan lebih dari angka DPI</text>
      </svg>
    );
  }

  if (scene.includes("pc-desk-ergo")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="20" y="24" width="144" height="72" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="92" y="49" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">Keyboard 75%</text>
        <text x="92" y="65" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">Gasket + Hot-Swap</text>
        <text x="92" y="80" textAnchor="middle" fontSize="8" fill="var(--text-muted)">Ajazz AK820 V2</text>
        <rect x="196" y="24" width="144" height="72" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="268" y="49" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--amber)">Kursi Mesh</text>
        <text x="268" y="65" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Lumbar + 90 Derajat</text>
        <text x="268" y="80" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">Prioritas #1 Kesehatan</text>
        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Postur netral mencegah nyeri punggung &amp; pergelangan tangan</text>
      </svg>
    );
  }

  if (scene.includes("pc-budget-pie")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="18" y="26" width="152" height="68" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="94" y="49" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">DDR4 Value (2026)</text>
        <text x="94" y="65" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">Hemat Rp4-6 jt di RAM</text>
        <text x="94" y="80" textAnchor="middle" fontSize="8" fill="var(--text-muted)">AM4 / LGA1700</text>
        <rect x="190" y="26" width="152" height="68" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="266" y="49" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--amber)">AM5 DDR5</text>
        <text x="266" y="65" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Upgrade ke X3D nanti</text>
        <text x="266" y="80" textAnchor="middle" fontSize="8" fill="var(--text-secondary)">B650M + 16GB VRAM</text>
        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Sesuaikan platform dengan realita lonjakan harga RAM/SSD 2026</text>
      </svg>
    );
  }

  if (scene.includes("pc-first-boot")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        {[
          { x: 14, lbl: "DP GPU" },
          { x: 84, lbl: "XMP/EXPO" },
          { x: 154, lbl: "240Hz" },
          { x: 224, lbl: "FreeSync" },
          { x: 294, lbl: "Driver" },
        ].map((step, idx) => (
          <g key={step.lbl}>
            <rect
              x={step.x}
              y="38"
              width="56"
              height="44"
              rx="7"
              fill={idx === 0 || idx === 2 ? "var(--amber-tint)" : "var(--surface)"}
              stroke={idx === 0 || idx === 2 ? "var(--amber)" : "var(--border-default)"}
              strokeWidth="1.4"
            />
            <text x={step.x + 28} y="56" textAnchor="middle" fontSize="8" fontFamily="monospace" fill="var(--text-muted)">0{idx + 1}</text>
            <text x={step.x + 28} y="70" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text-primary)">{step.lbl}</text>
          </g>
        ))}
        <text x="180" y="118" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">5 langkah wajib agar PC baru tidak mentok di 60Hz atau RAM pelan</text>
      </svg>
    );
  }

  // Editorial Swiss Technical Networking SVGs (viewBox 360x140, 92% neutral + 1 accent)
  if (scene.includes("net-cable-backbone")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="12" y="24" width="90" height="72" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="57" y="48" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--text-primary)">Data Center</text>
        <text x="57" y="65" textAnchor="middle" fontSize="9.5" fill="var(--text-secondary)">Server Global</text>
        <text x="57" y="81" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">SG / AS / EU</text>
        <line x1="102" y1="60" x2="129" y2="60" stroke="var(--amber)" strokeWidth="2" />
        <polygon points="134,60 126,56 126,64" fill="var(--amber)" />
        <rect x="135" y="24" width="90" height="72" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="180" y="48" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--amber)">Fiber Optik</text>
        <text x="180" y="65" textAnchor="middle" fontSize="9.5" fill="var(--text-primary)">Bawah Laut</text>
        <text x="180" y="81" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">&amp; ISP OLT</text>
        <line x1="225" y1="60" x2="252" y2="60" stroke="var(--text-primary)" strokeWidth="2" />
        <polygon points="257,60 249,56 249,64" fill="var(--text-primary)" />
        <rect x="258" y="24" width="90" height="72" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="303" y="48" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--text-primary)">Rumah</text>
        <text x="303" y="65" textAnchor="middle" fontSize="9.5" fill="var(--text-secondary)">ONT / Router</text>
        <text x="303" y="81" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">UTP / Wi-Fi</text>
        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Pulsa cahaya lintas samudra, listrik &amp; radio di meter terakhir</text>
      </svg>
    );
  }

  if (scene.includes("net-utp-pinout")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="14" y="18" width="154" height="84" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="91" y="38" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--text-primary)">2 Pasang (4 Pin)</text>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={43 + i * 26} y="48" width="18" height="24" rx="3" fill="var(--elevated)" stroke="var(--text-muted)" strokeWidth="1.2" />
        ))}
        <text x="91" y="90" textAnchor="middle" fontSize="9.5" fill="var(--text-secondary)">Maks 100 Mbps (FE)</text>

        <rect x="192" y="18" width="154" height="84" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="269" y="38" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--amber)">4 Pasang (8 Pin)</text>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <rect
            key={i}
            x={209 + i * 15}
            y="48"
            width="11"
            height="24"
            rx="2"
            fill={i === 0 || i === 1 || i === 2 || i === 5 ? "var(--text-primary)" : "var(--amber)"}
            opacity={i === 0 || i === 1 || i === 2 || i === 5 ? "0.7" : "0.9"}
          />
        ))}
        <text x="269" y="90" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="var(--text-primary)">1000 Mbps (GbE FD)</text>

        <text x="180" y="124" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Pin 1-8 utuh + port Gigabit wajib untuk 1 Gbps</text>
      </svg>
    );
  }

  if (scene.includes("net-gpon-fiber")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="18" y="16" width="324" height="32" rx="7" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="180" y="36" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="var(--text-primary)">OLT  ·  ODP Splitter 1:32  ·  SC/APC  ·  ONT</text>

        <rect x="18" y="64" width="102" height="38" rx="6" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="69" y="81" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">-15 s/d -23</text>
        <text x="69" y="94" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Zona Ideal</text>

        <rect x="129" y="64" width="102" height="38" rx="6" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="180" y="81" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--amber)">-25.69 dBm</text>
        <text x="180" y="94" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">Rawan Putus</text>

        <rect x="240" y="64" width="102" height="38" rx="6" fill="var(--surface)" stroke="var(--text-muted)" strokeWidth="1.3" strokeDasharray="4 3" />
        <text x="291" y="81" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-secondary)">&lt;= -27 dBm</text>
        <text x="291" y="94" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Batas LOS</text>

        <text x="180" y="124" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Tekukan kabel &amp; debu konektor melemahkan sinyal cahaya</text>
      </svg>
    );
  }

  if (scene.includes("net-wifi-channels")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <line x1="20" y1="96" x2="340" y2="96" stroke="var(--border-default)" strokeWidth="1.5" />
        <path d="M 28 96 Q 86 24 144 96" fill="var(--surface)" stroke="var(--text-primary)" strokeWidth="1.8" />
        <text x="86" y="78" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--text-primary)">Ch 1</text>

        <path d="M 122 96 Q 180 24 238 96" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="2" />
        <text x="180" y="78" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--amber)">Ch 6</text>

        <path d="M 216 96 Q 274 24 332 96" fill="var(--surface)" stroke="var(--text-muted)" strokeWidth="1.6" />
        <text x="274" y="78" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--text-secondary)">Ch 11</text>

        <path d="M 76 96 Q 134 38 192 96" fill="none" stroke="var(--text-muted)" strokeWidth="1.6" strokeDasharray="4 3" />
        <text x="134" y="28" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="var(--text-secondary)">Ch 4 Tabrak 1 &amp; 6</text>

        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Kunci lebar 20 MHz di Channel 1, 6, atau 11</text>
      </svg>
    );
  }

  if (scene.includes("net-switch-vs-router")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="20" y="22" width="142" height="78" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="91" y="46" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--text-primary)">Switch (Layer 2)</text>
        <text x="91" y="65" textAnchor="middle" fontSize="9.5" fill="var(--text-secondary)">Baca MAC Address</text>
        <text x="91" y="82" textAnchor="middle" fontSize="9" fill="var(--text-muted)">1 Gang / LAN Lokal</text>

        <line x1="162" y1="61" x2="192" y2="61" stroke="var(--amber)" strokeWidth="2" />
        <polygon points="197,61 189,57 189,65" fill="var(--amber)" />

        <rect x="198" y="22" width="142" height="78" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="269" y="46" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--amber)">Router (Layer 3)</text>
        <text x="269" y="65" textAnchor="middle" fontSize="9.5" fill="var(--text-primary)">Baca IP Address</text>
        <text x="269" y="82" textAnchor="middle" fontSize="9" fill="var(--text-secondary)">Antar Subnet / ISP</text>

        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Switch hubungkan tetangga; Router hubungkan jaringan</text>
      </svg>
    );
  }

  if (scene.includes("net-osi-layers")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="28" y="12" width="304" height="24" rx="5" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.3" />
        <text x="180" y="28" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--text-primary)">L7-L5: HTTP, DNS, TLS (Data / Payload)</text>
        <rect x="28" y="42" width="304" height="24" rx="5" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.5" />
        <text x="180" y="58" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--amber)">L4: TCP / UDP + Port (Segment / Datagram)</text>
        <rect x="28" y="72" width="304" height="24" rx="5" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.3" />
        <text x="180" y="88" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--text-secondary)">L3: IPv4 / IPv6 / ICMP (Packet)</text>
        <rect x="28" y="102" width="304" height="24" rx="5" fill="var(--elevated)" stroke="var(--border-default)" strokeWidth="1.3" />
        <text x="180" y="118" textAnchor="middle" fontSize="10" fill="var(--text-muted)">L2-L1: MAC, CRC, Kabel / Fiber (Frame / Bits)</text>
      </svg>
    );
  }

  if (scene.includes("net-ip-cidr")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="22" y="18" width="204" height="56" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="124" y="43" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--amber)">192.168.18.</text>
        <text x="124" y="61" textAnchor="middle" fontSize="9.5" fill="var(--text-primary)">24 bit Network (/24)</text>

        <rect x="234" y="18" width="104" height="56" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.5" />
        <text x="286" y="43" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text-primary)">36</text>
        <text x="286" y="61" textAnchor="middle" fontSize="9.5" fill="var(--text-secondary)">8 bit Host</text>

        <rect x="22" y="88" width="316" height="32" rx="7" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.2" />
        <text x="180" y="108" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="var(--text-secondary)">/24 = 254 host aktif · IPv4 32-bit vs IPv6 128-bit</text>
      </svg>
    );
  }

  if (scene.includes("net-nat-cgnat")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="14" y="22" width="96" height="72" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="62" y="47" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--text-primary)">RFC 1918</text>
        <text x="62" y="64" textAnchor="middle" fontSize="9.5" fill="var(--text-secondary)">192.168.x.x</text>
        <text x="62" y="80" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">IP Privat LAN</text>

        <line x1="110" y1="58" x2="127" y2="58" stroke="var(--text-muted)" strokeWidth="1.8" />
        <polygon points="131,58 124,54 124,62" fill="var(--text-muted)" />

        <rect x="132" y="22" width="96" height="72" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="180" y="47" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--amber)">CGNAT</text>
        <text x="180" y="64" textAnchor="middle" fontSize="9.5" fill="var(--text-primary)">100.64.x.x</text>
        <text x="180" y="80" textAnchor="middle" fontSize="8.5" fill="var(--text-secondary)">Shared ISP</text>

        <line x1="228" y1="58" x2="245" y2="58" stroke="var(--amber)" strokeWidth="1.8" />
        <polygon points="249,58 242,54 242,62" fill="var(--amber)" />

        <rect x="250" y="22" width="96" height="72" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="298" y="47" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--text-primary)">IP Publik</text>
        <text x="298" y="64" textAnchor="middle" fontSize="9.5" fill="var(--text-secondary)">1 IP Bersama</text>
        <text x="298" y="80" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Akses Internet</text>

        <text x="180" y="118" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Banyak rumah berbagi 1 IPv4 publik; IPv6 unik langsung</text>
      </svg>
    );
  }

  if (scene.includes("net-tcp-vs-udp")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="20" y="18" width="146" height="82" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="93" y="40" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--amber)">TCP</text>
        <text x="93" y="59" textAnchor="middle" fontSize="9.5" fill="var(--text-primary)">SYN · SYN-ACK · ACK</text>
        <text x="93" y="75" textAnchor="middle" fontSize="9" fill="var(--text-secondary)">Urut &amp; Kirim Ulang</text>
        <text x="93" y="90" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Web, API, File</text>

        <rect x="194" y="18" width="146" height="82" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.5" />
        <text x="267" y="40" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--text-primary)">UDP</text>
        <text x="267" y="59" textAnchor="middle" fontSize="9.5" fill="var(--text-secondary)">Kirim Langsung</text>
        <text x="267" y="75" textAnchor="middle" fontSize="9" fill="var(--text-muted)">Latensi Rendah</text>
        <text x="267" y="90" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Game, Voice, QUIC</text>

        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">TCP utamakan keutuhan data; UDP utamakan kecepatan</text>
      </svg>
    );
  }

  if (scene.includes("net-bgp-routing")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="16" y="24" width="96" height="70" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="64" y="52" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text-primary)">Static</text>
        <text x="64" y="70" textAnchor="middle" fontSize="9" fill="var(--text-muted)">Manual Kecil</text>

        <line x1="112" y1="59" x2="128" y2="59" stroke="var(--text-muted)" strokeWidth="1.8" />
        <polygon points="132,59 125,55 125,63" fill="var(--text-muted)" />

        <rect x="132" y="24" width="96" height="70" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="180" y="52" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text-primary)">OSPF</text>
        <text x="180" y="70" textAnchor="middle" fontSize="9" fill="var(--text-secondary)">1 Kantor / AS</text>

        <line x1="228" y1="59" x2="244" y2="59" stroke="var(--amber)" strokeWidth="1.8" />
        <polygon points="248,59 241,55 241,63" fill="var(--amber)" />

        <rect x="248" y="24" width="96" height="70" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="296" y="52" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--amber)">BGP</text>
        <text x="296" y="70" textAnchor="middle" fontSize="9" fill="var(--text-primary)">Antar ISP</text>

        <text x="180" y="118" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">BGP menjadi penunjuk arah antar negara &amp; ISP</text>
      </svg>
    );
  }

  if (scene.includes("net-mtu-packet")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="20" y="20" width="184" height="32" rx="6" fill="var(--surface)" stroke="var(--text-muted)" strokeWidth="1.4" strokeDasharray="4 3" />
        <text x="112" y="40" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--text-secondary)">Paket 1500B (DF=1)</text>
        <line x1="234" y1="16" x2="234" y2="100" stroke="var(--amber)" strokeWidth="2.4" />
        <text x="288" y="40" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-muted)">DROP (Terlalu Besar)</text>

        <rect x="20" y="66" width="152" height="32" rx="6" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="96" y="86" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--amber)">MTU 1480B</text>
        <line x1="172" y1="82" x2="262" y2="82" stroke="var(--amber)" strokeWidth="2" />
        <polygon points="268,82 260,78 260,86" fill="var(--amber)" />
        <text x="298" y="86" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">LOLOS</text>

        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Payload 1452B + 20B IP + 8B ICMP = 1480B efektif</text>
      </svg>
    );
  }

  if (scene.includes("net-dns-tls")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="16" y="24" width="96" height="70" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="64" y="52" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text-primary)">DNS</text>
        <text x="64" y="70" textAnchor="middle" fontSize="9" fill="var(--text-muted)">Record A / AAAA</text>

        <line x1="112" y1="59" x2="128" y2="59" stroke="var(--amber)" strokeWidth="1.8" />
        <polygon points="132,59 125,55 125,63" fill="var(--amber)" />

        <rect x="132" y="24" width="96" height="70" rx="8" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="180" y="52" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--amber)">TLS 1.3</text>
        <text x="180" y="70" textAnchor="middle" fontSize="9" fill="var(--text-primary)">Kunci 1-RTT</text>

        <line x1="228" y1="59" x2="244" y2="59" stroke="var(--amber)" strokeWidth="1.8" />
        <polygon points="248,59 241,55 241,63" fill="var(--amber)" />

        <rect x="248" y="24" width="96" height="70" rx="8" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="296" y="52" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text-primary)">HTTPS</text>
        <text x="296" y="70" textAnchor="middle" fontSize="9" fill="var(--text-secondary)">Port 443</text>

        <text x="180" y="118" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Cari alamat (DNS), kunci pipa (TLS), kirim data (HTTP)</text>
      </svg>
    );
  }

  if (scene.includes("net-vpn-dualstack")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="20" y="18" width="320" height="34" rx="7" fill="var(--surface)" stroke="var(--text-muted)" strokeWidth="1.3" strokeDasharray="4 3" />
        <text x="180" y="39" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--text-secondary)">IPv4 Langsung: Hop macet · Loss 40-80% · Timeout</text>

        <rect x="20" y="62" width="320" height="40" rx="7" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.6" />
        <text x="180" y="80" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--amber)">Tunnel WARP (MASQUE via IPv6)</text>
        <text x="180" y="95" textAnchor="middle" fontSize="9" fill="var(--text-primary)">Paket IPv4 dibungkus rapi ke colo SIN (~24 ms)</text>

        <text x="180" y="124" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Membelokkan trafik dari hop IPv4 macet ke jalur IPv6 bersih</text>
      </svg>
    );
  }

  if (scene.includes("net-cloud-k8s")) {
    return (
      <svg viewBox="0 0 360 140" aria-hidden="true" className="w-full h-full">
        <rect x="16" y="14" width="328" height="88" rx="9" fill="var(--surface)" stroke="var(--border-default)" strokeWidth="1.4" strokeDasharray="5 3" />
        <text x="180" y="32" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--amber)">Cloud VPC (Public + Private Subnet)</text>

        <rect x="30" y="42" width="84" height="46" rx="6" fill="var(--inset)" stroke="var(--border-default)" strokeWidth="1.3" />
        <text x="72" y="62" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">Ingress</text>
        <text x="72" y="77" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">Router URL</text>

        <line x1="114" y1="65" x2="134" y2="65" stroke="var(--amber)" strokeWidth="1.8" />
        <polygon points="138,65 131,61 131,69" fill="var(--amber)" />

        <rect x="138" y="42" width="84" height="46" rx="6" fill="var(--inset)" stroke="var(--border-default)" strokeWidth="1.3" />
        <text x="180" y="62" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">Service</text>
        <text x="180" y="77" textAnchor="middle" fontSize="8.5" fill="var(--text-muted)">CoreDNS</text>

        <line x1="222" y1="65" x2="242" y2="65" stroke="var(--amber)" strokeWidth="1.8" />
        <polygon points="246,65 239,61 239,69" fill="var(--amber)" />

        <rect x="246" y="42" width="84" height="46" rx="6" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="1.5" />
        <text x="288" y="62" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--amber)">Pods</text>
        <text x="288" y="77" textAnchor="middle" fontSize="8.5" fill="var(--text-primary)">mTLS Mesh</text>

        <text x="180" y="122" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">Kabel &amp; firewall fisik kini diwujudkan sebagai software (SDN)</text>
      </svg>
    );
  }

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
    <figure className="my-3 rounded-2xl bg-[var(--inset)] border border-[var(--border-default)] p-4 sm:p-5 space-y-3.5">
      <figcaption className="text-xs font-semibold text-center text-[var(--text-primary)] tracking-tight">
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
              } rounded-xl text-center font-semibold leading-snug text-balance ${getDiagramNodeTone(
                node.tone
              )}`}
            >
              {node.label}
            </div>
            {idx < nodes.length - 1 ? (
              <>
                <ArrowRight
                  aria-hidden="true"
                  className="hidden sm:block w-3.5 h-3.5 text-[var(--text-muted)] shrink-0"
                />
                <ArrowDown
                  aria-hidden="true"
                  className="sm:hidden w-3.5 h-3.5 text-[var(--text-muted)] shrink-0"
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
    <section className="my-4 rounded-2xl border border-[var(--border-default)] bg-[var(--inset)] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2.5 pb-3 border-b border-[var(--border-subtle)]">
        <div className="space-y-1 min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-mono uppercase tracking-wider text-[var(--amber)] font-semibold">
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
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--amber)] cursor-pointer transition-colors shrink-0"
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
        className={`group w-full max-w-3xl mx-auto ${
          scene.includes("net-") || scene.includes("pc-") ? "h-40 sm:h-52" : "h-52 sm:h-64"
        } rounded-xl bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber)] p-3 sm:p-4 flex items-center justify-center cursor-zoom-in transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)]`}
      >
        <div className="w-full h-full transition-transform duration-200 group-hover:scale-[1.01] motion-reduce:transition-none">
          <AnalogyIllustrationSvg scene={scene} />
        </div>
      </button>

      <div
        className={`grid gap-4 pt-1 ${
          concept && metaphor
            ? "grid-cols-1 md:grid-cols-2 md:divide-x md:divide-[var(--border-subtle)]"
            : "grid-cols-1"
        }`}
      >
        {concept ? (
          <div className="space-y-1">
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Konsep Teknis
            </div>
            <p className={`text-[var(--text-secondary)] ${calloutClass}`}>
              {renderInline(concept)}
            </p>
          </div>
        ) : null}

        {metaphor ? (
          <div className={`space-y-1 ${concept ? "md:pl-4" : ""}`}>
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-[var(--amber)] font-semibold">
              Bayangkan Seperti Ini
            </div>
            <p className={`text-[var(--text-primary)] ${calloutClass}`}>
              {renderInline(metaphor)}
            </p>
          </div>
        ) : null}
      </div>

      {takeaway ? (
        <div className="border-l-2 border-[var(--amber)] pl-3 py-1 text-xs text-[var(--text-secondary)] leading-relaxed">
          <strong className="font-semibold text-[var(--text-primary)]">Intinya: </strong>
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
        if (b.kind === "interactive") {
          return <InteractiveLessonDiagram key={idx} spec={b.spec} />;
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
                  className={`max-h-[560px] w-full mx-auto rounded-xl object-contain transition-transform duration-200 group-hover:scale-[1.01] motion-reduce:transition-none ${
                    isPaperSketchAsset(b.src)
                      ? "ciel-paper-sketch border border-[var(--border-subtle)]"
                      : ""
                  }`}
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
