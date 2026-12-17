import { Chess } from "chess.js";

export type BotEloLevel = 800 | 1000 | 1200;

export type MoveQualityGrade =
  | "Teori"
  | "Bagus"
  | "Kurang Tepat"
  | "Kesalahan"
  | "Blunder";

export interface EnginePvLine {
  multipv: number;
  uciMove: string;
  evalCp: number;
  mate: number | null;
  pvMoves: string[];
}

export interface EngineAnalysisResult {
  bestMove: string;
  evalCp: number;
  mate: number | null;
  depth: number;
  lines: EnginePvLine[];
  source: "wasm" | "remote" | "fallback";
}

export interface ParsedUciInfo {
  depth: number;
  multipv: number;
  cp: number | null;
  mate: number | null;
  pvMoves: string[];
}

/**
 * Convert UCI engine score (from side-to-move POV) into White's centipawn POV.
 */
export function normalizeScoreToWhiteCp(
  scoreVal: number,
  turn: "w" | "b",
  isMate: boolean
): { evalCp: number; mate: number | null } {
  const sign = turn === "w" ? 1 : -1;
  if (isMate) {
    const mateVal = scoreVal * sign;
    const evalCp = mateVal > 0 ? 10000 - Math.abs(mateVal) * 10 : -10000 + Math.abs(mateVal) * 10;
    return { evalCp, mate: mateVal };
  }
  return { evalCp: scoreVal * sign, mate: null };
}

/** Parse a single UCI `info ...` stdout line into structured eval + PV fields. */
export function parseUciInfoLine(line: string): ParsedUciInfo | null {
  if (!line.startsWith("info ") || !line.includes(" pv ")) return null;

  const depthMatch = line.match(/\bdepth\s+(\d+)/);
  const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
  const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
  const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
  const pvMatch = line.match(/\bpv\s+(.+)$/);

  if (!pvMatch) return null;
  const pvMoves = pvMatch[1].trim().split(/\s+/).filter(Boolean);
  if (pvMoves.length === 0) return null;

  return {
    depth: depthMatch ? Number(depthMatch[1]) : 1,
    multipv: multipvMatch ? Number(multipvMatch[1]) : 1,
    cp: cpMatch ? Number(cpMatch[1]) : null,
    mate: mateMatch ? Number(mateMatch[1]) : null,
    pvMoves,
  };
}

/**
 * Grade a player's move based on centipawn loss from the mover's perspective.
 */
export function classifyCpLoss(cpLoss: number, isInBook = false): MoveQualityGrade {
  if (isInBook && cpLoss <= 75) return "Teori";
  if (cpLoss <= 45) return "Bagus";
  if (cpLoss <= 130) return "Kurang Tepat";
  if (cpLoss <= 280) return "Kesalahan";
  return "Blunder";
}

/**
 * Pick a human-calibrated UCI move from MultiPV candidates so 800-1200 bots feel realistic.
 */
export function selectCalibratedUciMove(
  lines: EnginePvLine[],
  turn: "w" | "b",
  elo: BotEloLevel,
  randomRoll = Math.random()
): string | null {
  if (lines.length === 0) return null;
  if (lines.length === 1) return lines[0].uciMove;

  // Sort from mover's best POV (highest evalCp for White, lowest evalCp for Black)
  const sorted = [...lines].sort((a, b) =>
    turn === "w" ? b.evalCp - a.evalCp : a.evalCp - b.evalCp
  );

  const bestScore = sorted[0].evalCp;
  const maxAllowedDrop = elo === 800 ? 220 : elo === 1000 ? 130 : 65;

  const viable = sorted.filter((line) => {
    const drop = turn === "w" ? bestScore - line.evalCp : line.evalCp - bestScore;
    // Avoid picking moves that immediately walk into forced mate if avoidable
    if (line.mate !== null && ((turn === "w" && line.mate < 0) || (turn === "b" && line.mate > 0))) {
      return false;
    }
    return drop <= maxAllowedDrop;
  });

  const pool = viable.length > 0 ? viable : [sorted[0]];

  if (elo === 1200) {
    if (randomRoll < 0.72 || pool.length === 1) return pool[0].uciMove;
    return pool[1].uciMove;
  }
  if (elo === 1000) {
    if (randomRoll < 0.48 || pool.length === 1) return pool[0].uciMove;
    const idx = Math.min(pool.length - 1, randomRoll < 0.82 ? 1 : 2);
    return pool[idx].uciMove;
  }
  // 800 Elo: frequent human inaccuracies, rarely plays top engine move every turn
  if (randomRoll < 0.3 || pool.length === 1) return pool[0].uciMove;
  const idx = Math.min(pool.length - 1, 1 + Math.floor(((randomRoll - 0.3) / 0.7) * (pool.length - 1)));
  return pool[idx].uciMove;
}

/**
 * Browser Web Worker controller for Stockfish 19 lite-single WASM with remote fallback.
 */
export class ChessEngineClient {
  private worker: Worker | null = null;
  private readyPromise: Promise<boolean> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private terminated = false;

  private initWorker(): Promise<boolean> {
    if (this.readyPromise) return this.readyPromise;
    if (typeof window === "undefined" || typeof Worker === "undefined") {
      return Promise.resolve(false);
    }

    this.readyPromise = new Promise<boolean>((resolve) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(false);
        }
      }, 9000);

      try {
        const w = new Worker("/stockfish/stockfish-19-lite-single.js");
        this.worker = w;

        const onInitMsg = (ev: MessageEvent) => {
          const line = String(ev.data || "");
          if (line.includes("uciok")) {
            w.postMessage("setoption name Skill Level value 0");
            w.postMessage("isready");
          } else if (line.includes("readyok")) {
            w.removeEventListener("message", onInitMsg);
            window.clearTimeout(timer);
            if (!settled) {
              settled = true;
              resolve(true);
            }
          }
        };

        w.addEventListener("message", onInitMsg);
        w.addEventListener("error", () => {
          window.clearTimeout(timer);
          if (!settled) {
            settled = true;
            resolve(false);
          }
        });
        w.postMessage("uci");
      } catch {
        window.clearTimeout(timer);
        if (!settled) {
          settled = true;
          resolve(false);
        }
      }
    });

    return this.readyPromise;
  }

  public analyze(
    fen: string,
    opts: { depth?: number; multiPv?: number; skillLevel?: number } = {}
  ): Promise<EngineAnalysisResult> {
    const task = this.queue.then(() => this.runAnalysis(fen, opts));
    this.queue = task.catch(() => undefined);
    return task;
  }

  private async runAnalysis(
    fen: string,
    opts: { depth?: number; multiPv?: number; skillLevel?: number }
  ): Promise<EngineAnalysisResult> {
    const depth = opts.depth ?? 10;
    const multiPv = opts.multiPv ?? 3;
    const skillLevel = opts.skillLevel ?? 20;
    const turn = (fen.split(/\s+/)[1] === "b" ? "b" : "w") as "w" | "b";

    if (!this.terminated) {
      const ok = await this.initWorker();
      if (ok && this.worker) {
        const wasmRes = await this.queryWorker(this.worker, fen, turn, depth, multiPv, skillLevel);
        if (wasmRes) return wasmRes;
      }
    }

    // Fallback 1: Public Stockfish.online API
    try {
      const encoded = encodeURIComponent(fen);
      const res = await fetch(
        `https://stockfish.online/api/s/v2.php?fen=${encoded}&depth=${Math.min(depth, 12)}`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          success?: boolean;
          evaluation?: number | null;
          mate?: number | null;
          bestmove?: string;
          continuation?: string;
        };
        if (data.success && data.bestmove) {
          const uciMatch = data.bestmove.match(/bestmove\s+([a-h][1-8][a-h][1-8][qrbn]?)/);
          const bestMove = uciMatch?.[1] || "";
          const evalCp =
            typeof data.mate === "number"
              ? data.mate > 0
                ? 9500
                : -9500
              : Math.round((data.evaluation ?? 0) * 100);
          if (bestMove) {
            return {
              bestMove,
              evalCp,
              mate: typeof data.mate === "number" ? data.mate : null,
              depth,
              lines: [
                {
                  multipv: 1,
                  uciMove: bestMove,
                  evalCp,
                  mate: typeof data.mate === "number" ? data.mate : null,
                  pvMoves: (data.continuation || bestMove).split(/\s+/).filter(Boolean),
                },
              ],
              source: "remote",
            };
          }
        }
      }
    } catch {
      // Fall through to deterministic fallback
    }

    // Fallback 2: First legal capture or center move via chess.js
    const chess = new Chess(fen);
    const legal = chess.moves({ verbose: true });
    const picked = legal.find((m) => m.captured) || legal[0];
    const uci = picked ? `${picked.from}${picked.to}${picked.promotion || ""}` : "";
    return {
      bestMove: uci,
      evalCp: 0,
      mate: null,
      depth: 1,
      lines: uci ? [{ multipv: 1, uciMove: uci, evalCp: 0, mate: null, pvMoves: [uci] }] : [],
      source: "fallback",
    };
  }

  private queryWorker(
    worker: Worker,
    fen: string,
    turn: "w" | "b",
    depth: number,
    multiPv: number,
    skillLevel: number
  ): Promise<EngineAnalysisResult | null> {
    return new Promise((resolve) => {
      const latestByPv = new Map<number, EnginePvLine>();
      let maxDepth = 0;
      let done = false;

      const timer = window.setTimeout(() => {
        if (!done) {
          done = true;
          worker.removeEventListener("message", onMsg);
          worker.postMessage("stop");
          resolve(null);
        }
      }, 6500);

      const onMsg = (ev: MessageEvent) => {
        const line = String(ev.data || "");
        const parsed = parseUciInfoLine(line);
        if (parsed) {
          maxDepth = Math.max(maxDepth, parsed.depth);
          const isMate = parsed.mate !== null;
          const rawScore = isMate ? parsed.mate! : parsed.cp ?? 0;
          const norm = normalizeScoreToWhiteCp(rawScore, turn, isMate);
          latestByPv.set(parsed.multipv, {
            multipv: parsed.multipv,
            uciMove: parsed.pvMoves[0],
            evalCp: norm.evalCp,
            mate: norm.mate,
            pvMoves: parsed.pvMoves,
          });
        } else if (line.startsWith("bestmove ")) {
          if (done) return;
          done = true;
          window.clearTimeout(timer);
          worker.removeEventListener("message", onMsg);

          const uci = line.split(/\s+/)[1] || "";
          const lines = Array.from(latestByPv.values()).sort((a, b) => a.multipv - b.multipv);
          const top = lines[0];
          resolve({
            bestMove: uci || top?.uciMove || "",
            evalCp: top?.evalCp ?? 0,
            mate: top?.mate ?? null,
            depth: maxDepth || depth,
            lines,
            source: "wasm",
          });
        }
      };

      worker.addEventListener("message", onMsg);
      worker.postMessage(`setoption name MultiPV value ${multiPv}`);
      worker.postMessage(`setoption name Skill Level value ${skillLevel}`);
      worker.postMessage(`position fen ${fen}`);
      worker.postMessage(`go depth ${depth}`);
    });
  }

  public terminate() {
    this.terminated = true;
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // ignore
      }
      this.worker = null;
    }
  }
}

/** Convert a UCI string like "e2e4" or "e7e8q" into chess.js move object. */
export function uciToMoveObj(uci: string): { from: string; to: string; promotion?: string } | null {
  const clean = (uci || "").trim();
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(clean)) return null;
  return {
    from: clean.slice(0, 2),
    to: clean.slice(2, 4),
    promotion: clean[4],
  };
}
