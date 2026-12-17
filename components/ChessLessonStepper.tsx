"use client";

import React, { useMemo, useState } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  SkipForward,
} from "lucide-react";

interface ChessLessonStepperProps {
  rawConfig: string;
}

interface ParsedChessSnippet {
  title: string;
  orientation: "white" | "black";
  moves: string[];
  notes: Record<number, string>;
}

function parseChessSnippet(raw: string): ParsedChessSnippet {
  const lines = raw.split(/\r?\n/);
  let title = "Simulasi Posisi Opening";
  let orientation: "white" | "black" = "white";
  let moves: string[] = [];
  const notes: Record<number, string> = {};
  let inNotes = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (inNotes) {
      const noteMatch = trimmed.match(/^(\d+)\s*:\s*(.+)$/);
      if (noteMatch) {
        notes[Number(noteMatch[1])] = noteMatch[2].trim();
        continue;
      }
    }

    if (/^title\s*:/i.test(trimmed)) {
      title = trimmed.replace(/^title\s*:/i, "").trim() || title;
      inNotes = false;
    } else if (/^orientation\s*:/i.test(trimmed)) {
      const val = trimmed.replace(/^orientation\s*:/i, "").trim().toLowerCase();
      orientation = val === "black" ? "black" : "white";
      inNotes = false;
    } else if (/^moves\s*:/i.test(trimmed)) {
      const rawMoves = trimmed.replace(/^moves\s*:/i, "").trim();
      moves = rawMoves
        .replace(/\d+\.+/g, " ")
        .split(/\s+/)
        .map((m) => m.trim())
        .filter(Boolean);
      inNotes = false;
    } else if (/^notes\s*:/i.test(trimmed)) {
      inNotes = true;
    }
  }

  return { title, orientation, moves, notes };
}

/**
 * Interactive step-through mini chessboard rendered inside Markdown lesson articles.
 */
export function ChessLessonStepper({ rawConfig }: ChessLessonStepperProps) {
  const parsed = useMemo(() => parseChessSnippet(rawConfig), [rawConfig]);

  const timeline = useMemo(() => {
    const game = new Chess();
    const frames: Array<{
      fen: string;
      san: string | null;
      from: string | null;
      to: string | null;
      note: string;
    }> = [
      {
        fen: game.fen(),
        san: null,
        from: null,
        to: null,
        note: parsed.notes[0] || "Posisi awal papan. Tekan tombol maju untuk melihat alur langkah.",
      },
    ];

    parsed.moves.forEach((san, idx) => {
      try {
        const res = game.move(san);
        if (res) {
          const stepNum = idx + 1;
          const movePair = `${Math.ceil(stepNum / 2)}${stepNum % 2 === 1 ? "." : "..."} ${res.san}`;
          frames.push({
            fen: game.fen(),
            san: res.san,
            from: res.from,
            to: res.to,
            note: parsed.notes[stepNum] || `Langkah ${movePair}`,
          });
        }
      } catch {
        // Ignore invalid trailing notation safely
      }
    });

    return frames;
  }, [parsed]);

  const [ply, setPly] = useState(() => Math.max(0, timeline.length - 1));
  const safePly = Math.min(ply, timeline.length - 1);
  const current = timeline[safePly];

  const squareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};
    if (current.from) {
      styles[current.from] = { backgroundColor: "rgba(235, 210, 130, 0.42)" };
    }
    if (current.to) {
      styles[current.to] = { backgroundColor: "rgba(132, 186, 150, 0.48)" };
    }
    return styles;
  }, [current.from, current.to]);

  const arrows = useMemo(() => {
    if (!current.from || !current.to) return [];
    return [
      {
        startSquare: current.from,
        endSquare: current.to,
        color: "rgba(218, 165, 62, 0.78)",
      },
    ];
  }, [current.from, current.to]);

  return (
    <figure className="my-3 rounded-2xl bg-[var(--inset)] border border-[var(--amber-border)] p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-xs font-bold text-[var(--amber)] tracking-tight">
          {parsed.title}
        </figcaption>
        <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] text-[10.5px] font-mono text-[var(--text-muted)]">
          Perspektif {parsed.orientation === "white" ? "Putih" : "Hitam"} · {safePly}/{timeline.length - 1}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[270px_1fr] gap-4 items-start">
        <div className="w-full max-w-[270px] mx-auto sm:mx-0 rounded-xl overflow-hidden border border-[var(--border-default)] shadow-xs">
          <Chessboard
            options={{
              id: `lesson-board-${parsed.title.slice(0, 16)}`,
              position: current.fen,
              boardOrientation: parsed.orientation,
              allowDragging: false,
              showNotation: true,
              squareStyles,
              arrows,
              darkSquareStyle: { backgroundColor: "#7e6b54" },
              lightSquareStyle: { backgroundColor: "#eee4d1" },
            }}
          />
        </div>

        <div className="space-y-3 min-w-0">
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] p-3 text-xs leading-relaxed text-[var(--text-primary)]">
            {current.san ? (
              <span className="inline-block mr-1.5 px-2 py-0.5 rounded-md bg-[var(--amber-tint)] border border-[var(--amber-border)] font-mono font-bold text-[var(--amber)]">
                {Math.ceil(safePly / 2)}
                {safePly % 2 === 1 ? "." : "..."} {current.san}
              </span>
            ) : null}
            <span>{current.note}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPly(0)}
              disabled={safePly === 0}
              aria-label="Ke posisi awal"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--amber-border)] disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Awal</span>
            </button>
            <button
              type="button"
              onClick={() => setPly((p) => Math.max(0, p - 1))}
              disabled={safePly === 0}
              aria-label="Langkah sebelumnya"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--amber-border)] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Mundur</span>
            </button>
            <button
              type="button"
              onClick={() => setPly((p) => Math.min(timeline.length - 1, p + 1))}
              disabled={safePly >= timeline.length - 1}
              aria-label="Langkah berikutnya"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold disabled:opacity-40 cursor-pointer"
            >
              <span>Maju</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPly(timeline.length - 1)}
              disabled={safePly >= timeline.length - 1}
              aria-label="Ke posisi akhir"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--amber-border)] disabled:opacity-40 cursor-pointer"
            >
              <SkipForward className="w-3 h-3" />
              <span>Akhir</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {timeline.slice(1).map((step, idx) => {
              const stepPly = idx + 1;
              const active = stepPly === safePly;
              return (
                <button
                  key={`${step.san}-${stepPly}`}
                  type="button"
                  onClick={() => setPly(stepPly)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-mono border cursor-pointer transition-colors ${
                    active
                      ? "bg-[var(--amber-tint)] border-[var(--amber)] text-[var(--amber)] font-bold"
                      : "bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
                  }`}
                >
                  {stepPly % 2 === 1 ? `${Math.ceil(stepPly / 2)}. ` : ""}
                  {step.san}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </figure>
  );
}
